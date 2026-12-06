package cn.ae.slang;

import com.intellij.lexer.LexerBase;
import com.intellij.psi.TokenType;
import com.intellij.psi.tree.IElementType;
import org.jetbrains.annotations.NotNull;
import org.jetbrains.annotations.Nullable;

import java.util.List;

public class SlangLexer extends LexerBase {
    private static final List<String> OPERATIONS = List.of(
            "<<=", ">>=", "&&=", "||=", "==", "!=", ">=", "<=", "=>",
            "++", "--", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=",
            "<<", ">>", "&&", "||"
    );

    private CharSequence buffer = "";
    private int start;
    private int end;
    private IElementType tokenType;

    @Override
    public void start(@NotNull CharSequence buffer, int startOffset, int endOffset, int initialState) {
        this.buffer = buffer;
        this.start = Math.max(0, Math.min(startOffset, buffer.length()));
        this.end = this.start;
        locateToken();
    }

    @Override
    public int getState() {
        return 0;
    }

    @Override
    public @Nullable IElementType getTokenType() {
        return tokenType;
    }

    @Override
    public int getTokenStart() {
        return start;
    }

    @Override
    public int getTokenEnd() {
        return end;
    }

    @Override
    public void advance() {
        start = end;
        locateToken();
    }

    @Override
    public @NotNull CharSequence getBufferSequence() {
        return buffer;
    }

    @Override
    public int getBufferEnd() {
        return buffer.length();
    }

    private void locateToken() {
        tokenType = null;
        int len = buffer.length();
        if (start >= len) {
            end = start;
            return;
        }
        int i = start;
        char c = buffer.charAt(i);

        if (Character.isWhitespace(c)) {
            while (i < len && Character.isWhitespace(buffer.charAt(i))) i++;
            end = i;
            tokenType = TokenType.WHITE_SPACE;
            return;
        }
        if (c == '/' && i + 1 < len && buffer.charAt(i + 1) == '/') {
            i += 2;
            while (i < len && buffer.charAt(i) != '\n') i++;
            end = i;
            tokenType = SlangTokenTypes.LINE_COMMENT;
            return;
        }
        if (c == '/' && i + 1 < len && buffer.charAt(i + 1) == '*') {
            i += 2;
            while (i + 1 < len && !(buffer.charAt(i) == '*' && buffer.charAt(i + 1) == '/')) i++;
            i = Math.min(len, i + 2);
            end = i;
            tokenType = SlangTokenTypes.BLOCK_COMMENT;
            return;
        }
        if (c == '"' || c == '\'' || c == '`') {
            i++;
            while (i < len) {
                char ch = buffer.charAt(i);
                if (ch == '\\' && i + 1 < len) {
                    i += 2;
                    continue;
                }
                if (ch == c) {
                    i++;
                    break;
                }
                i++;
            }
            end = i;
            tokenType = SlangTokenTypes.STRING;
            return;
        }
        if (c >= '0' && c <= '9') {
            end = scanNumber(i);
            tokenType = SlangTokenTypes.NUMBER;
            return;
        }
        if (isIdentifierStart(c)) {
            i++;
            while (i < len && isIdentifierPart(buffer.charAt(i))) i++;
            end = i;
            String word = buffer.subSequence(start, i).toString();
            tokenType = SlangKeywords.SET.contains(word) ? SlangTokenTypes.KEYWORD : SlangTokenTypes.IDENTIFIER;
            return;
        }
        for (String op : OPERATIONS) {
            if (buffer.length() - i >= op.length() && buffer.subSequence(i, i + op.length()).toString().equals(op)) {
                end = i + op.length();
                tokenType = SlangTokenTypes.OPERATION;
                return;
            }
        }
        i++;
        end = i;
        if (c == '(' || c == ')') tokenType = SlangTokenTypes.PARENTHESES;
        else if (c == '{' || c == '}') tokenType = SlangTokenTypes.BRACES;
        else if (c == '[' || c == ']') tokenType = SlangTokenTypes.BRACKETS;
        else if (c == ';') tokenType = SlangTokenTypes.SEMICOLON;
        else if (c == ',') tokenType = SlangTokenTypes.COMMA;
        else if (c == '.') tokenType = SlangTokenTypes.DOT;
        else tokenType = SlangTokenTypes.OPERATION;
    }

    private int scanNumber(int i) {
        int len = buffer.length();
        if (buffer.charAt(i) == '0' && i + 1 < len) {
            char radix = buffer.charAt(i + 1);
            if (radix == 'x' || radix == 'X') {
                int j = i + 2;
                while (j < len && isHexDigit(buffer.charAt(j))) j++;
                return j > i + 2 ? j : i + 1;
            }
            if (radix == 'b' || radix == 'B') {
                int j = i + 2;
                while (j < len && (buffer.charAt(j) == '0' || buffer.charAt(j) == '1')) j++;
                return j > i + 2 ? j : i + 1;
            }
            if (radix == 'o' || radix == 'O') {
                int j = i + 2;
                while (j < len && buffer.charAt(j) >= '0' && buffer.charAt(j) <= '7') j++;
                return j > i + 2 ? j : i + 1;
            }
        }
        int j = i;
        while (j < len && Character.isDigit(buffer.charAt(j))) j++;
        if (j + 1 < len && buffer.charAt(j) == '.' && Character.isDigit(buffer.charAt(j + 1))) {
            j++;
            while (j < len && Character.isDigit(buffer.charAt(j))) j++;
        }
        if (j < len && (buffer.charAt(j) == 'e' || buffer.charAt(j) == 'E')) {
            int k = j + 1;
            if (k < len && (buffer.charAt(k) == '+' || buffer.charAt(k) == '-')) k++;
            if (k < len && Character.isDigit(buffer.charAt(k))) {
                j = k;
                while (j < len && Character.isDigit(buffer.charAt(j))) j++;
            }
        }
        return j;
    }

    private static boolean isIdentifierStart(char c) {
        return c == '_' || c == '$' || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
    }

    private static boolean isIdentifierPart(char c) {
        return isIdentifierStart(c) || (c >= '0' && c <= '9');
    }

    private static boolean isHexDigit(char c) {
        return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F');
    }
}
