package com.farfxgames.whoru;

import android.content.ComponentName;
import android.content.Intent;
import android.content.res.AssetManager;
import android.provider.Settings;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "LanHost")
public class LanHostPlugin extends Plugin {

    private static final String WS_MAGIC = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
    private static final String[] PALETTE = {
        "#e11d48", "#2563eb", "#10b981", "#f59e0b", "#8b5cf6",
        "#06b6d4", "#ec4899", "#84cc16", "#f97316", "#e2e8f0"
    };

    private static final int DISCOVERY_PORT = 39888;
    private static final String DISCOVERY_MAGIC = "WHORU_DISCOVER";

    private ServerSocket serverSocket;
    private DatagramSocket discoverySocket;
    private volatile boolean running = false;
    private int activePort = 3000;
    private ExecutorService pool;
    private final ExecutorService helperPool = Executors.newCachedThreadPool();
    private final Map<String, GameRoom> rooms = new ConcurrentHashMap<>();
    private final Random random = new Random();

    private static class ConnectedPlayer {
        String id;
        String name;
        String color;
        String hatId = "none";
        String visorId = "standard";
        String petId = "none";
        boolean isHost;
        boolean ready;
        boolean micEnabled;
        WsClient client;
        double x, y, z, yaw;
        String disguisedAsId;
    }

    private static class GameRoom {
        String code;
        String hostId;
        String status = "lobby";
        String mode = "lan";
        String mapId = "sovereign";
        boolean noBots = false;
        final Map<String, ConnectedPlayer> players = new ConcurrentHashMap<>();
    }

    private class WsClient {
        final Socket socket;
        final OutputStream out;
        final String clientId;
        String activeRoomCode = null;
        volatile boolean open = true;

        WsClient(Socket socket, OutputStream out, String clientId) {
            this.socket = socket;
            this.out = out;
            this.clientId = clientId;
        }

        synchronized void sendJson(JSONObject obj) {
            if (!open) return;
            try {
                byte[] payload = obj.toString().getBytes(StandardCharsets.UTF_8);
                int len = payload.length;
                ByteArrayOutputStream frame = new ByteArrayOutputStream(len + 10);
                frame.write(0x81); // FIN + Text frame
                if (len <= 125) {
                    frame.write(len);
                } else if (len <= 65535) {
                    frame.write(126);
                    frame.write((len >> 8) & 0xFF);
                    frame.write(len & 0xFF);
                } else {
                    frame.write(127);
                    for (int i = 7; i >= 0; i--) {
                        frame.write((int) (((long) len >> (i * 8)) & 0xFF));
                    }
                }
                frame.write(payload);
                out.write(frame.toByteArray());
                out.flush();
            } catch (IOException e) {
                close();
            }
        }

        synchronized void sendPong(byte[] data) {
            if (!open) return;
            try {
                int len = Math.min(125, data.length);
                out.write(0x8A);
                out.write(len);
                if (len > 0) out.write(data, 0, len);
                out.flush();
            } catch (IOException ignored) {
            }
        }

        void close() {
            open = false;
            try {
                socket.close();
            } catch (IOException ignored) {
            }
        }
    }

    @PluginMethod
    public void getLanIps(PluginCall call) {
        JSObject ret = new JSObject();
        JSArray arr = new JSArray();
        for (String ip : detectLanIps()) {
            arr.put(ip);
        }
        ret.put("lanIps", arr);
        call.resolve(ret);
    }

    @PluginMethod
    public void openHotspotSettings(PluginCall call) {
        boolean opened = false;
        try {
            Intent tether = new Intent();
            tether.setComponent(new ComponentName("com.android.settings", "com.android.settings.TetherSettings"));
            tether.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(tether);
            opened = true;
        } catch (Exception ignored) {
            try {
                Intent wireless = new Intent(Settings.ACTION_WIRELESS_SETTINGS);
                wireless.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(wireless);
                opened = true;
            } catch (Exception ignored2) {
                try {
                    Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(fallback);
                    opened = true;
                } catch (Exception ignored3) {
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void openWifiSettings(PluginCall call) {
        boolean opened = false;
        try {
            Intent wifi = new Intent(Settings.ACTION_WIFI_SETTINGS);
            wifi.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(wifi);
            opened = true;
        } catch (Exception ignored) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
                opened = true;
            } catch (Exception ignored2) {
            }
        }
        JSObject ret = new JSObject();
        ret.put("opened", opened);
        call.resolve(ret);
    }

    @PluginMethod
    public void discoverHosts(PluginCall call) {
        helperPool.submit(() -> {
            JSArray hostsArr = new JSArray();
            try {
                List<String> myIps = detectLanIps();
                // Always probe common Android & Windows Hotspot gateway IPs + subnet .1 gateways
                List<String> candidateIps = new ArrayList<>();
                for (String myIp : myIps) {
                    String[] parts = myIp.split("\\.");
                    if (parts.length == 4) {
                        String gw = parts[0] + "." + parts[1] + "." + parts[2] + ".1";
                        if (!gw.equals(myIp) && !candidateIps.contains(gw)) {
                            candidateIps.add(gw);
                        }
                    }
                }
                for (String preset : new String[]{"192.168.43.1", "172.20.10.1", "192.168.137.1"}) {
                    if (!myIps.contains(preset) && !candidateIps.contains(preset)) {
                        candidateIps.add(preset);
                    }
                }

                Map<String, JSONObject> foundByIp = new ConcurrentHashMap<>();

                // 1. UDP Broadcast Discovery for ~550ms
                try (DatagramSocket sock = new DatagramSocket()) {
                    sock.setBroadcast(true);
                    sock.setSoTimeout(550);
                    byte[] req = DISCOVERY_MAGIC.getBytes(StandardCharsets.UTF_8);
                    try {
                        sock.send(new DatagramPacket(req, req.length, InetAddress.getByName("255.255.255.255"), DISCOVERY_PORT));
                    } catch (Exception ignored) {
                    }
                    for (String myIp : myIps) {
                        String[] parts = myIp.split("\\.");
                        if (parts.length == 4) {
                            String bcast = parts[0] + "." + parts[1] + "." + parts[2] + ".255";
                            try {
                                sock.send(new DatagramPacket(req, req.length, InetAddress.getByName(bcast), DISCOVERY_PORT));
                            } catch (Exception ignored) {
                            }
                        }
                    }
                    long deadline = System.currentTimeMillis() + 550;
                    byte[] buf = new byte[4096];
                    while (System.currentTimeMillis() < deadline) {
                        try {
                            DatagramPacket dp = new DatagramPacket(buf, buf.length);
                            sock.receive(dp);
                            String srcIp = dp.getAddress() != null ? dp.getAddress().getHostAddress() : null;
                            if (srcIp != null && !myIps.contains(srcIp)) {
                                String body = new String(dp.getData(), 0, dp.getLength(), StandardCharsets.UTF_8);
                                JSONObject payload = new JSONObject(body);
                                if ("WHORU_HOST".equals(payload.optString("type"))) {
                                    int port = payload.optInt("port", 3000);
                                    JSONObject hostObj = new JSONObject();
                                    hostObj.put("ip", srcIp);
                                    hostObj.put("port", port);
                                    hostObj.put("url", "http://" + srcIp + ":" + port);
                                    hostObj.put("rooms", payload.optJSONArray("rooms") != null ? payload.optJSONArray("rooms") : new JSONArray());
                                    foundByIp.put(srcIp, hostObj);
                                }
                            }
                        } catch (Exception ignored) {
                            break;
                        }
                    }
                } catch (Exception ignored) {
                }

                // 2. Direct HTTP probe on gateway IPs
                for (String ip : candidateIps) {
                    if (foundByIp.containsKey(ip)) continue;
                    try {
                        URL url = new URL("http://" + ip + ":3000/api/rooms");
                        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                        conn.setConnectTimeout(600);
                        conn.setReadTimeout(600);
                        if (conn.getResponseCode() == 200) {
                            try (InputStream is = conn.getInputStream(); ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                                byte[] b = new byte[2048];
                                int n;
                                while ((n = is.read(b)) != -1) bos.write(b, 0, n);
                                JSONObject resp = new JSONObject(new String(bos.toByteArray(), StandardCharsets.UTF_8));
                                JSONArray rArr = resp.optJSONArray("rooms");
                                if (rArr != null) {
                                    JSONObject hostObj = new JSONObject();
                                    hostObj.put("ip", ip);
                                    hostObj.put("port", 3000);
                                    hostObj.put("url", "http://" + ip + ":3000");
                                    hostObj.put("rooms", rArr);
                                    foundByIp.put(ip, hostObj);
                                }
                            }
                        }
                        conn.disconnect();
                    } catch (Exception ignored) {
                    }
                }

                for (JSONObject h : foundByIp.values()) {
                    hostsArr.put(JSObject.fromJSONObject(h));
                }
            } catch (Exception ignored) {
            }
            JSObject ret = new JSObject();
            ret.put("hosts", hostsArr);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void startServer(PluginCall call) {
        int port = call.getInt("port", 3000);
        try {
            if (!running) {
                activePort = port;
                serverSocket = new ServerSocket();
                serverSocket.setReuseAddress(true);
                serverSocket.bind(new InetSocketAddress(port));
                running = true;
                pool = Executors.newCachedThreadPool();
                pool.submit(this::acceptLoop);
                pool.submit(this::udpDiscoveryLoop);
            }
            JSObject ret = new JSObject();
            ret.put("running", true);
            ret.put("port", activePort);
            JSArray arr = new JSArray();
            for (String ip : detectLanIps()) {
                arr.put(ip);
            }
            ret.put("lanIps", arr);
            call.resolve(ret);
        } catch (IOException e) {
            call.reject("Could not start mobile LAN server: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopServer(PluginCall call) {
        shutdownServer();
        JSObject ret = new JSObject();
        ret.put("running", false);
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        shutdownServer();
        helperPool.shutdownNow();
        super.handleOnDestroy();
    }

    private void shutdownServer() {
        running = false;
        if (discoverySocket != null) {
            try {
                discoverySocket.close();
            } catch (Exception ignored) {
            }
            discoverySocket = null;
        }
        if (serverSocket != null) {
            try {
                serverSocket.close();
            } catch (IOException ignored) {
            }
            serverSocket = null;
        }
        if (pool != null) {
            pool.shutdownNow();
            pool = null;
        }
        rooms.clear();
    }

    private void udpDiscoveryLoop() {
        try {
            discoverySocket = new DatagramSocket(null);
            discoverySocket.setReuseAddress(true);
            discoverySocket.setBroadcast(true);
            discoverySocket.bind(new InetSocketAddress(DISCOVERY_PORT));
            byte[] buf = new byte[512];
            while (running && discoverySocket != null && !discoverySocket.isClosed()) {
                DatagramPacket packet = new DatagramPacket(buf, buf.length);
                discoverySocket.receive(packet);
                String msg = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.UTF_8).trim();
                if (DISCOVERY_MAGIC.equals(msg)) {
                    JSONObject reply = new JSONObject();
                    reply.put("type", "WHORU_HOST");
                    reply.put("port", activePort);
                    reply.put("rooms", buildRoomsJsonArray());
                    byte[] respBytes = reply.toString().getBytes(StandardCharsets.UTF_8);
                    DatagramPacket resp = new DatagramPacket(respBytes, respBytes.length, packet.getAddress(), packet.getPort());
                    discoverySocket.send(resp);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void acceptLoop() {
        while (running && serverSocket != null && !serverSocket.isClosed()) {
            try {
                Socket clientSock = serverSocket.accept();
                if (pool != null) {
                    pool.submit(() -> handleConnection(clientSock));
                }
            } catch (IOException e) {
                if (!running) break;
            }
        }
    }

    private void handleConnection(Socket socket) {
        try {
            BufferedInputStream rawIn = new BufferedInputStream(socket.getInputStream());
            OutputStream out = socket.getOutputStream();

            StringBuilder headerBuf = new StringBuilder();
            int cur;
            while ((cur = rawIn.read()) != -1) {
                headerBuf.append((char) cur);
                int len = headerBuf.length();
                if (len >= 4 && headerBuf.substring(len - 4).equals("\r\n\r\n")) {
                    break;
                }
                if (len > 16384) {
                    socket.close();
                    return;
                }
            }

            String headerStr = headerBuf.toString();
            if (headerStr.isEmpty()) {
                socket.close();
                return;
            }

            String[] lines = headerStr.split("\r\n");
            String[] reqParts = lines[0].split(" ");
            String method = reqParts.length > 0 ? reqParts[0].toUpperCase(Locale.US) : "GET";
            String fullPath = reqParts.length > 1 ? reqParts[1] : "/";
            String pathOnly = fullPath.split("\\?")[0];

            String upgrade = "";
            String wsKey = "";
            for (int i = 1; i < lines.length; i++) {
                int idx = lines[i].indexOf(':');
                if (idx > 0) {
                    String k = lines[i].substring(0, idx).trim().toLowerCase(Locale.US);
                    String v = lines[i].substring(idx + 1).trim();
                    if (k.equals("upgrade")) upgrade = v.toLowerCase(Locale.US);
                    else if (k.equals("sec-websocket-key")) wsKey = v;
                }
            }

            if ("websocket".equals(upgrade) && "/ws".equals(pathOnly) && !wsKey.isEmpty()) {
                handleWebSocket(socket, rawIn, out, wsKey);
            } else {
                handleHttp(method, pathOnly, out);
                socket.close();
            }
        } catch (Exception ignored) {
            try {
                socket.close();
            } catch (IOException ignored2) {
            }
        }
    }

    private void handleHttp(String method, String pathOnly, OutputStream out) throws Exception {
        if ("OPTIONS".equals(method)) {
            writeHttpResponse(out, "204 No Content", "text/plain", new byte[0]);
            return;
        }
        if ("/api/health".equals(pathOnly)) {
            JSONObject obj = new JSONObject();
            obj.put("ok", true);
            obj.put("rooms", rooms.size());
            writeHttpResponse(out, "200 OK", "application/json; charset=utf-8",
                obj.toString().getBytes(StandardCharsets.UTF_8));
            return;
        }
        if ("/api/network-info".equals(pathOnly)) {
            JSONObject obj = new JSONObject();
            JSONArray arr = new JSONArray();
            for (String ip : detectLanIps()) arr.put(ip);
            obj.put("lanIps", arr);
            obj.put("port", activePort);
            writeHttpResponse(out, "200 OK", "application/json; charset=utf-8",
                obj.toString().getBytes(StandardCharsets.UTF_8));
            return;
        }
        if ("/api/rooms".equals(pathOnly)) {
            JSONObject obj = new JSONObject();
            obj.put("rooms", buildRoomsJsonArray());
            writeHttpResponse(out, "200 OK", "application/json; charset=utf-8",
                obj.toString().getBytes(StandardCharsets.UTF_8));
            return;
        }

        String rel = pathOnly.equals("/") ? "index.html" : pathOnly.replaceAll("^/+", "");
        if (rel.contains("..")) {
            writeHttpResponse(out, "403 Forbidden", "text/plain", new byte[0]);
            return;
        }

        AssetManager assets = getContext().getAssets();
        byte[] fileBytes = readAssetBytes(assets, "public/" + rel);
        String servedName = rel;
        if (fileBytes == null) {
            fileBytes = readAssetBytes(assets, "public/index.html");
            servedName = "index.html";
        }
        if (fileBytes == null) {
            writeHttpResponse(out, "404 Not Found", "text/plain",
                "Not Found".getBytes(StandardCharsets.UTF_8));
            return;
        }
        writeHttpResponse(out, "200 OK", guessMime(servedName), fileBytes);
    }

    private byte[] readAssetBytes(AssetManager assets, String path) {
        try (InputStream is = assets.open(path);
             ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = is.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        } catch (IOException e) {
            return null;
        }
    }

    private void writeHttpResponse(OutputStream out, String status, String mime, byte[] body) throws IOException {
        String headers = "HTTP/1.1 " + status + "\r\n" +
            "Content-Type: " + mime + "\r\n" +
            "Content-Length: " + body.length + "\r\n" +
            "Access-Control-Allow-Origin: *\r\n" +
            "Access-Control-Allow-Methods: GET,POST,OPTIONS\r\n" +
            "Access-Control-Allow-Headers: Content-Type\r\n" +
            "Cache-Control: no-store\r\n" +
            "Connection: close\r\n\r\n";
        out.write(headers.getBytes(StandardCharsets.US_ASCII));
        if (body.length > 0) out.write(body);
        out.flush();
    }

    private String guessMime(String name) {
        String lower = name.toLowerCase(Locale.US);
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".json") || lower.endsWith(".webmanifest")) return "application/json; charset=utf-8";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".ico")) return "image/x-icon";
        return "application/octet-stream";
    }

    private void handleWebSocket(Socket socket, BufferedInputStream rawIn, OutputStream out, String wsKey) throws Exception {
        try {
            socket.setTcpNoDelay(true);
        } catch (Exception ignored) {
        }
        MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
        byte[] hash = sha1.digest((wsKey + WS_MAGIC).getBytes(StandardCharsets.US_ASCII));
        String accept = Base64.encodeToString(hash, Base64.NO_WRAP);

        String resp = "HTTP/1.1 101 Switching Protocols\r\n" +
            "Upgrade: websocket\r\n" +
            "Connection: Upgrade\r\n" +
            "Sec-WebSocket-Accept: " + accept + "\r\n\r\n";
        out.write(resp.getBytes(StandardCharsets.US_ASCII));
        out.flush();

        String clientId = "p_" + Integer.toHexString(random.nextInt(0xFFFFFF));
        WsClient client = new WsClient(socket, out, clientId);

        JSONObject welcome = new JSONObject();
        welcome.put("type", "welcome");
        welcome.put("clientId", clientId);
        client.sendJson(welcome);

        DataInputStream din = new DataInputStream(rawIn);
        ByteArrayOutputStream fragmentBuf = new ByteArrayOutputStream();
        try {
            while (client.open && running) {
                int b0 = din.read();
                if (b0 == -1) break;
                int b1 = din.read();
                if (b1 == -1) break;

                boolean fin = (b0 & 0x80) != 0;
                int opcode = b0 & 0x0F;
                boolean masked = (b1 & 0x80) != 0;
                long payloadLen = b1 & 0x7F;

                if (payloadLen == 126) {
                    payloadLen = din.readUnsignedShort();
                } else if (payloadLen == 127) {
                    payloadLen = din.readLong();
                }

                if (payloadLen < 0 || payloadLen > 4_000_000) break;

                byte[] mask = new byte[4];
                if (masked) din.readFully(mask);

                byte[] data = new byte[(int) payloadLen];
                din.readFully(data);
                if (masked) {
                    for (int i = 0; i < data.length; i++) {
                        data[i] = (byte) (data[i] ^ mask[i % 4]);
                    }
                }

                if (opcode == 0x8) { // Close
                    break;
                } else if (opcode == 0x9) { // Ping
                    client.sendPong(data);
                    continue;
                } else if (opcode == 0xA) { // Pong
                    continue;
                } else if (opcode == 0x1 || opcode == 0x0) {
                    fragmentBuf.write(data);
                    if (fin) {
                        String text = new String(fragmentBuf.toByteArray(), StandardCharsets.UTF_8);
                        fragmentBuf.reset();
                        onWsMessage(client, text);
                    }
                }
            }
        } catch (IOException ignored) {
        } finally {
            client.close();
            if (client.activeRoomCode != null) {
                GameRoom r = rooms.get(client.activeRoomCode);
                if (r != null) leaveRoom(r, clientId);
            }
        }
    }

    private void onWsMessage(WsClient client, String raw) {
        try {
            JSONObject msg = new JSONObject(raw);
            String type = msg.optString("type", "");

            if ("room:create".equals(type)) {
                String name = clampStr(msg.optString("name", "Sailor"), 18);
                String mode = "lan".equals(msg.optString("mode")) ? "lan" : "online";
                String reqColor = msg.optString("color", "");
                String hatId = clampStr(msg.optString("hatId", "none"), 24);
                String visorId = clampStr(msg.optString("visorId", "standard"), 24);
                String petId = clampStr(msg.optString("petId", "none"), 24);
                String code = generateRoomCode();
                ConnectedPlayer p = new ConnectedPlayer();
                p.id = client.clientId;
                p.name = name;
                p.color = reqColor.startsWith("#") ? clampStr(reqColor, 16) : PALETTE[0];
                p.hatId = hatId;
                p.visorId = visorId;
                p.petId = petId;
                p.isHost = true;
                p.ready = true;
                p.client = client;

                GameRoom room = new GameRoom();
                room.code = code;
                room.hostId = client.clientId;
                room.mode = mode;
                room.players.put(client.clientId, p);
                rooms.put(code, room);
                client.activeRoomCode = code;

                JSONObject joined = new JSONObject();
                joined.put("type", "room:joined");
                joined.put("code", code);
                joined.put("clientId", client.clientId);
                joined.put("hostId", room.hostId);
                joined.put("noBots", room.noBots);
                joined.put("mapId", room.mapId);
                joined.put("players", serializePlayers(room));
                client.sendJson(joined);
                return;
            }

            if ("room:join".equals(type)) {
                String code = msg.optString("code", "").trim().toUpperCase(Locale.US);
                String name = clampStr(msg.optString("name", "Sailor"), 18);
                String reqColor = msg.optString("color", "");
                String hatId = clampStr(msg.optString("hatId", "none"), 24);
                String visorId = clampStr(msg.optString("visorId", "standard"), 24);
                String petId = clampStr(msg.optString("petId", "none"), 24);
                GameRoom room = rooms.get(code);
                if (room == null) {
                    sendError(client, "Room not found. Check the 4-letter code.");
                    return;
                }
                if (room.players.size() >= 10) {
                    sendError(client, "Ship is full (10/10 passengers).");
                    return;
                }
                if ("playing".equals(room.status)) {
                    sendError(client, "This voyage has already departed.");
                    return;
                }
                ConnectedPlayer p = new ConnectedPlayer();
                p.id = client.clientId;
                p.name = name;
                p.color = pickAvailableColor(room, reqColor);
                p.hatId = hatId;
                p.visorId = visorId;
                p.petId = petId;
                p.isHost = false;
                p.ready = true;
                p.client = client;
                room.players.put(client.clientId, p);
                client.activeRoomCode = code;

                JSONArray playersArr = serializePlayers(room);
                JSONObject joined = new JSONObject();
                joined.put("type", "room:joined");
                joined.put("code", code);
                joined.put("clientId", client.clientId);
                joined.put("hostId", room.hostId);
                joined.put("noBots", room.noBots);
                joined.put("mapId", room.mapId);
                joined.put("players", playersArr);
                client.sendJson(joined);

                JSONObject broadcast = new JSONObject();
                broadcast.put("type", "room:players");
                broadcast.put("hostId", room.hostId);
                broadcast.put("players", playersArr);
                broadcastRoom(room, broadcast, client.clientId);
                return;
            }

            if (client.activeRoomCode == null) return;
            GameRoom room = rooms.get(client.activeRoomCode);
            if (room == null) return;

            if ("room:chat".equals(type)) {
                ConnectedPlayer sender = room.players.get(client.clientId);
                if (sender == null) return;
                String text = clampStr(msg.optString("text", "").trim(), 200);
                if (text.isEmpty()) return;

                JSONObject mObj = new JSONObject();
                mObj.put("id", System.currentTimeMillis() + "_" + random.nextInt(9999));
                mObj.put("senderId", sender.id);
                mObj.put("senderName", sender.name);
                mObj.put("senderColor", sender.color);
                mObj.put("text", text);
                mObj.put("timestamp", System.currentTimeMillis());

                JSONObject out = new JSONObject();
                out.put("type", "room:chat");
                out.put("message", mObj);
                broadcastRoom(room, out, null);
                return;
            }

            if ("room:settings".equals(type) && room.hostId.equals(client.clientId)) {
                room.noBots = msg.optBoolean("noBots", false);
                JSONObject out = new JSONObject();
                out.put("type", "room:settings");
                out.put("noBots", room.noBots);
                broadcastRoom(room, out, null);
                return;
            }

            if ("player:update_look".equals(type)) {
                ConnectedPlayer p = room.players.get(client.clientId);
                if (p == null) return;
                String newName = msg.optString("name", "").trim();
                if (!newName.isEmpty()) p.name = clampStr(newName, 18);
                String newColor = msg.optString("color", "");
                if (newColor.startsWith("#")) p.color = clampStr(newColor, 16);
                if (msg.has("hatId")) p.hatId = clampStr(msg.optString("hatId", "none"), 24);
                if (msg.has("visorId")) p.visorId = clampStr(msg.optString("visorId", "standard"), 24);
                if (msg.has("petId")) p.petId = clampStr(msg.optString("petId", "none"), 24);
                JSONObject out = new JSONObject();
                out.put("type", "room:players");
                out.put("hostId", room.hostId);
                out.put("players", serializePlayers(room));
                broadcastRoom(room, out, null);
                return;
            }

            if ("match:start".equals(type) && room.hostId.equals(client.clientId)) {
                if (room.noBots && room.players.size() < 3) {
                    sendError(client, "At least 3 human players are required when bots are disabled.");
                    return;
                }
                room.status = "playing";
                room.mapId = msg.optString("mapId", "sovereign");
                JSONObject out = new JSONObject();
                out.put("type", "match:started");
                out.put("assignments", msg.opt("assignments"));
                out.put("mapId", room.mapId);
                out.put("seed", msg.optLong("seed", System.currentTimeMillis()));
                broadcastRoom(room, out, null);
                return;
            }

            if ("player:move".equals(type)) {
                ConnectedPlayer p = room.players.get(client.clientId);
                if (p == null) return;
                p.x = msg.optDouble("x", 0);
                p.y = msg.optDouble("y", 0);
                p.z = msg.optDouble("z", 0);
                p.yaw = msg.optDouble("yaw", 0);
                p.disguisedAsId = msg.isNull("disguisedAsId") ? null : msg.optString("disguisedAsId", null);

                JSONObject out = new JSONObject();
                out.put("type", "player:moved");
                out.put("id", client.clientId);
                out.put("x", p.x);
                out.put("y", p.y);
                out.put("z", p.z);
                out.put("yaw", p.yaw);
                out.put("speed", msg.optDouble("speed", 0));
                out.put("disguisedAsId", p.disguisedAsId != null ? p.disguisedAsId : JSONObject.NULL);
                broadcastRoom(room, out, client.clientId);
                return;
            }

            if ("game:kill".equals(type) || "game:report".equals(type) || "game:emergency".equals(type)
                || "game:vote".equals(type) || "game:task".equals(type) || "game:sabotage".equals(type)
                || "game:shield".equals(type) || "game:meeting_end".equals(type)) {
                msg.put("senderId", client.clientId);
                broadcastRoom(room, msg, null);
                return;
            }

            if ("rtc:offer".equals(type) || "rtc:answer".equals(type) || "rtc:ice".equals(type)) {
                String targetId = msg.optString("targetId", "");
                ConnectedPlayer target = room.players.get(targetId);
                if (target != null && target.client != null) {
                    msg.put("fromId", client.clientId);
                    target.client.sendJson(msg);
                }
                return;
            }

            if ("rtc:mic_state".equals(type)) {
                ConnectedPlayer sender = room.players.get(client.clientId);
                if (sender != null) {
                    sender.micEnabled = msg.optBoolean("micEnabled", false);
                    JSONObject out = new JSONObject();
                    out.put("type", "rtc:mic_state");
                    out.put("id", client.clientId);
                    out.put("micEnabled", sender.micEnabled);
                    broadcastRoom(room, out, null);
                }
                return;
            }

            if ("rtc:speaking".equals(type)) {
                JSONObject out = new JSONObject();
                out.put("type", "rtc:speaking");
                out.put("id", client.clientId);
                out.put("speaking", msg.optBoolean("speaking", false));
                broadcastRoom(room, out, client.clientId);
                return;
            }

            if ("room:leave".equals(type)) {
                leaveRoom(room, client.clientId);
                client.activeRoomCode = null;
            }
        } catch (Exception ignored) {
        }
    }

    private void leaveRoom(GameRoom room, String playerId) {
        room.players.remove(playerId);
        if (room.players.isEmpty()) {
            rooms.remove(room.code);
            return;
        }
        if (room.hostId.equals(playerId)) {
            ConnectedPlayer nextHost = room.players.values().iterator().next();
            nextHost.isHost = true;
            room.hostId = nextHost.id;
        }
        JSONObject out = new JSONObject();
        try {
            out.put("type", "room:players");
            out.put("hostId", room.hostId);
            out.put("players", serializePlayers(room));
            broadcastRoom(room, out, null);
        } catch (Exception ignored) {
        }
    }

    private void sendError(WsClient client, String message) {
        try {
            JSONObject err = new JSONObject();
            err.put("type", "room:error");
            err.put("message", message);
            client.sendJson(err);
        } catch (Exception ignored) {
        }
    }

    private void broadcastRoom(GameRoom room, JSONObject payload, String excludeId) {
        for (ConnectedPlayer p : room.players.values()) {
            if (excludeId != null && excludeId.equals(p.id)) continue;
            if (p.client != null) p.client.sendJson(payload);
        }
    }

    private JSONArray serializePlayers(GameRoom room) {
        JSONArray arr = new JSONArray();
        try {
            for (ConnectedPlayer p : room.players.values()) {
                JSONObject o = new JSONObject();
                o.put("id", p.id);
                o.put("name", p.name);
                o.put("color", p.color);
                o.put("hatId", p.hatId);
                o.put("visorId", p.visorId);
                o.put("petId", p.petId);
                o.put("isHost", p.isHost);
                o.put("ready", p.ready);
                o.put("micEnabled", p.micEnabled);
                arr.put(o);
            }
        } catch (Exception ignored) {
        }
        return arr;
    }

    private String pickAvailableColor(GameRoom room, String preferred) {
        if (preferred != null && preferred.startsWith("#")) {
            boolean used = false;
            for (ConnectedPlayer p : room.players.values()) {
                if (preferred.equalsIgnoreCase(p.color)) {
                    used = true;
                    break;
                }
            }
            if (!used) return clampStr(preferred, 16);
        }
        for (String c : PALETTE) {
            boolean used = false;
            for (ConnectedPlayer p : room.players.values()) {
                if (c.equals(p.color)) {
                    used = true;
                    break;
                }
            }
            if (!used) return c;
        }
        return PALETTE[room.players.size() % PALETTE.length];
    }

    private String generateRoomCode() {
        String chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        StringBuilder sb = new StringBuilder(4);
        for (int i = 0; i < 4; i++) {
            sb.append(chars.charAt(random.nextInt(chars.length())));
        }
        String code = sb.toString();
        return rooms.containsKey(code) ? generateRoomCode() : code;
    }

    private String clampStr(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    private JSONArray buildRoomsJsonArray() {
        JSONArray list = new JSONArray();
        try {
            for (GameRoom r : rooms.values()) {
                ConnectedPlayer host = r.players.get(r.hostId);
                JSONObject item = new JSONObject();
                item.put("code", r.code);
                item.put("hostName", host != null ? host.name : "Captain");
                item.put("playerCount", r.players.size());
                item.put("maxPlayers", 10);
                item.put("status", r.status);
                item.put("mode", r.mode);
                item.put("mapId", r.mapId);
                item.put("noBots", r.noBots);
                list.put(item);
            }
        } catch (Exception ignored) {
        }
        return list;
    }

    private List<String> detectLanIps() {
        List<String> priorityHotspot = new ArrayList<>();
        List<String> wifiIps = new ArrayList<>();
        List<String> otherIps = new ArrayList<>();
        try {
            Enumeration<NetworkInterface> nets = NetworkInterface.getNetworkInterfaces();
            for (NetworkInterface ni : Collections.list(nets)) {
                if (ni.isLoopback() || !ni.isUp()) continue;
                String ifName = ni.getName() != null ? ni.getName().toLowerCase(Locale.US) : "";
                // Skip cellular carrier / VPN tunnels that cannot serve LAN hotspot clients
                if (ifName.startsWith("rmnet") || ifName.startsWith("ccmni") || ifName.startsWith("tun")
                    || ifName.startsWith("ppp") || ifName.startsWith("dummy")) {
                    continue;
                }
                for (InetAddress addr : Collections.list(ni.getInetAddresses())) {
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress()) {
                        String host = addr.getHostAddress();
                        if (host == null) continue;
                        if (ifName.startsWith("ap") || ifName.startsWith("swlan") || ifName.startsWith("softap")
                            || host.startsWith("192.168.43.") || host.startsWith("192.168.137.")
                            || host.startsWith("172.20.10.")) {
                            if (!priorityHotspot.contains(host)) priorityHotspot.add(host);
                        } else if (ifName.startsWith("wlan") || host.startsWith("192.168.")) {
                            if (!wifiIps.contains(host)) wifiIps.add(host);
                        } else {
                            if (!otherIps.contains(host)) otherIps.add(host);
                        }
                    }
                }
            }
        } catch (Exception ignored) {
        }
        List<String> result = new ArrayList<>();
        result.addAll(priorityHotspot);
        result.addAll(wifiIps);
        result.addAll(otherIps);
        return result;
    }
}
