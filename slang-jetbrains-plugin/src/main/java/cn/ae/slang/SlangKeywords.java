package cn.ae.slang;

import java.util.List;
import java.util.Set;

public final class SlangKeywords {
    public static final List<String> WORDS = List.of(
            "public", "private", "async", "sync", "static", "unstatic",
            "link", "module", "class", "enum", "interface", "implements",
            "function", "var", "as", "operation", "cast", "value", "of",
            "void", "boolean", "number", "string",
            "vm", "break", "continue", "return", "throw", "await",
            "try", "catch", "finally", "foreach", "delete",
            "if", "else", "switch", "case", "default", "for", "while", "do",
            "new", "null", "true", "false"
    );
    public static final Set<String> SET = Set.copyOf(WORDS);

    private SlangKeywords() {
    }
}
