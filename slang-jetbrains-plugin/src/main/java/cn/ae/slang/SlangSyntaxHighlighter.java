package cn.ae.slang;

import com.intellij.lexer.Lexer;
import com.intellij.openapi.editor.colors.TextAttributesKey;
import com.intellij.openapi.fileTypes.SyntaxHighlighterBase;
import com.intellij.psi.tree.IElementType;
import org.jetbrains.annotations.NotNull;

public class SlangSyntaxHighlighter extends SyntaxHighlighterBase {
    private static final TextAttributesKey[] KEYWORD_KEYS = pack(SlangTextAttributes.KEYWORD);
    private static final TextAttributesKey[] NUMBER_KEYS = pack(SlangTextAttributes.NUMBER);
    private static final TextAttributesKey[] STRING_KEYS = pack(SlangTextAttributes.STRING);
    private static final TextAttributesKey[] LINE_COMMENT_KEYS = pack(SlangTextAttributes.LINE_COMMENT);
    private static final TextAttributesKey[] BLOCK_COMMENT_KEYS = pack(SlangTextAttributes.BLOCK_COMMENT);
    private static final TextAttributesKey[] OPERATION_KEYS = pack(SlangTextAttributes.OPERATION);
    private static final TextAttributesKey[] PARENTHESES_KEYS = pack(SlangTextAttributes.PARENTHESES);
    private static final TextAttributesKey[] BRACES_KEYS = pack(SlangTextAttributes.BRACES);
    private static final TextAttributesKey[] BRACKETS_KEYS = pack(SlangTextAttributes.BRACKETS);
    private static final TextAttributesKey[] EMPTY_KEYS = new TextAttributesKey[0];

    @Override
    public @NotNull Lexer getHighlightingLexer() {
        return new SlangLexer();
    }

    @Override
    public TextAttributesKey @NotNull [] getTokenHighlights(IElementType tokenType) {
        if (tokenType == SlangTokenTypes.KEYWORD) return KEYWORD_KEYS;
        if (tokenType == SlangTokenTypes.NUMBER) return NUMBER_KEYS;
        if (tokenType == SlangTokenTypes.STRING) return STRING_KEYS;
        if (tokenType == SlangTokenTypes.LINE_COMMENT) return LINE_COMMENT_KEYS;
        if (tokenType == SlangTokenTypes.BLOCK_COMMENT) return BLOCK_COMMENT_KEYS;
        if (tokenType == SlangTokenTypes.OPERATION) return OPERATION_KEYS;
        if (tokenType == SlangTokenTypes.PARENTHESES) return PARENTHESES_KEYS;
        if (tokenType == SlangTokenTypes.BRACES) return BRACES_KEYS;
        if (tokenType == SlangTokenTypes.BRACKETS) return BRACKETS_KEYS;
        if (tokenType == SlangTokenTypes.SEMICOLON
                || tokenType == SlangTokenTypes.COMMA
                || tokenType == SlangTokenTypes.DOT) return OPERATION_KEYS;
        return EMPTY_KEYS;
    }
}
