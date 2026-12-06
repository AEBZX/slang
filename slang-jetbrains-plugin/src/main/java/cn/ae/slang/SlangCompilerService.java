package cn.ae.slang;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.intellij.codeInsight.daemon.DaemonCodeAnalyzer;
import com.intellij.execution.configurations.PathEnvironmentVariableUtil;
import com.intellij.openapi.application.ApplicationManager;
import com.intellij.openapi.diagnostic.Logger;
import com.intellij.openapi.project.Project;
import com.intellij.psi.PsiFile;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

public final class SlangCompilerService {
    public record Symbol(String name, String kind, String detail) {
    }

    private static final Logger LOG = Logger.getInstance(SlangCompilerService.class);
    private static final int CACHE_LIMIT = 8;
    private static final long TIMEOUT_SECONDS = 5;
    private static final Map<String, List<Symbol>> CACHE = new LinkedHashMap<>(16, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, List<Symbol>> eldest) {
            return size() > CACHE_LIMIT;
        }
    };
    private static volatile Path runtime;

    private static final Set<String> PENDING = ConcurrentHashMap.newKeySet();

    public static List<Symbol> symbols(Project project, String text) {
        List<Symbol> cached = cached(text);
        if (cached != null) return cached;
        List<Symbol> symbols = run(text);
        synchronized (CACHE) {
            CACHE.put(text, symbols);
        }
        return symbols;
    }

    public static List<Symbol> cached(String text) {
        synchronized (CACHE) {
            return CACHE.get(text);
        }
    }

    public static void request(PsiFile file) {
        String text = file.getText();
        if (!PENDING.add(text)) return;
        ApplicationManager.getApplication().executeOnPooledThread(() -> {
            try {
                List<Symbol> symbols = run(text);
                synchronized (CACHE) {
                    CACHE.put(text, symbols);
                }
            } finally {
                PENDING.remove(text);
            }
            ApplicationManager.getApplication().invokeLater(() -> {
                if (file.isValid()) DaemonCodeAnalyzer.getInstance(file.getProject()).restart(file);
            });
        });
    }

    private static List<Symbol> run(String text) {
        Path dir = runtime();
        if (dir == null) {
            LOG.warn("slang: compiler resources are missing");
            return List.of();
        }
        File node = PathEnvironmentVariableUtil.findInPath("node");
        String command = node == null ? "node" : node.getAbsolutePath();
        Process process;
        try {
            process = new ProcessBuilder(command,
                    dir.resolve("runner.mjs").toString(),
                    dir.resolve("tooling.js").toString())
                    .redirectError(ProcessBuilder.Redirect.DISCARD)
                    .start();
        } catch (IOException e) {
            LOG.warn("slang: cannot start node (" + command + ")", e);
            return List.of();
        }
        JsonObject payload = new JsonObject();
        payload.addProperty("source", text);
        try (OutputStream stdin = process.getOutputStream()) {
            stdin.write(payload.toString().getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            process.destroyForcibly();
            return List.of();
        }
        try {
            if (!process.waitFor(TIMEOUT_SECONDS, TimeUnit.SECONDS)) {
                LOG.warn("slang: node timed out");
                process.destroyForcibly();
                return List.of();
            }
            if (process.exitValue() != 0) {
                LOG.warn("slang: node exited with " + process.exitValue());
                return List.of();
            }
            String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            if (!output.startsWith("[")) return List.of();
            JsonArray array = JsonParser.parseString(output).getAsJsonArray();
            List<Symbol> symbols = new ArrayList<>(array.size());
            for (JsonElement element : array) {
                JsonObject object = element.getAsJsonObject();
                symbols.add(new Symbol(string(object, "name"), string(object, "kind"), string(object, "detail")));
            }
            return symbols;
        } catch (Exception e) {
            process.destroyForcibly();
            return List.of();
        }
    }

    private static String string(JsonObject object, String key) {
        return object.has(key) && !object.get(key).isJsonNull() ? object.get(key).getAsString() : "";
    }

    private static Path runtime() {
        Path dir = runtime;
        if (dir != null) return dir;
        synchronized (SlangCompilerService.class) {
            if (runtime != null) return runtime;
            try {
                Path temp = Files.createTempDirectory("slang-plugin-");
                copy("/compiler/tooling.js", temp.resolve("tooling.js"));
                copy("/compiler/runner.mjs", temp.resolve("runner.mjs"));
                runtime = temp;
                return temp;
            } catch (IOException e) {
                return null;
            }
        }
    }

    private static void copy(String resource, Path target) throws IOException {
        try (InputStream input = SlangCompilerService.class.getResourceAsStream(resource)) {
            if (input == null) throw new IOException("missing resource " + resource);
            Files.copy(input, target, StandardCopyOption.REPLACE_EXISTING);
        }
    }

    private SlangCompilerService() {
    }
}
