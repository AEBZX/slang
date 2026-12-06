package cn.ae.slang;

public final class SlangIndent {
    public record Target(String inner, String closing, boolean split) {
    }

    public static Target compute(String previousLine, String after, String unit) {
        String code = stripLineComment(previousLine);
        String indent = leadingWhitespace(code);
        String trimmed = code.trim();
        String tail = after.trim();
        boolean opening = !trimmed.isEmpty() && "{[(".indexOf(trimmed.charAt(trimmed.length() - 1)) >= 0;
        boolean closingOnly = tail.equals("}") || tail.equals(")") || tail.equals("]");
        if (trimmed.isEmpty() && closingOnly)
            return new Target(indent + unit, indent, true);
        if (opening && closingOnly)
            return new Target(indent + unit, indent, true);
        return new Target(indent + (opening ? unit : ""), indent, false);
    }

    static String stripLineComment(String text) {
        boolean inString = false;
        char quote = 0;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (inString) {
                if (c == '\\' && i + 1 < text.length()) {
                    i++;
                    continue;
                }
                if (c == quote) inString = false;
                continue;
            }
            if (c == '"' || c == '\'' || c == '`') {
                inString = true;
                quote = c;
                continue;
            }
            if (c == '/' && i + 1 < text.length() && text.charAt(i + 1) == '/')
                return text.substring(0, i);
        }
        return text;
    }

    static String leadingWhitespace(String text) {
        int i = 0;
        while (i < text.length() && (text.charAt(i) == ' ' || text.charAt(i) == '\t')) i++;
        return text.substring(0, i);
    }

    private SlangIndent() {
    }
}
