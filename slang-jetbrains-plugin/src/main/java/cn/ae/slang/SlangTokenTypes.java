package cn.ae.slang;

import com.intellij.psi.TokenType;
import com.intellij.psi.tree.IElementType;
import com.intellij.psi.tree.TokenSet;

public interface SlangTokenTypes {
    IElementType KEYWORD = new SlangTokenType("KEYWORD");
    IElementType IDENTIFIER = new SlangTokenType("IDENTIFIER");
    IElementType NUMBER = new SlangTokenType("NUMBER");
    IElementType STRING = new SlangTokenType("STRING");
    IElementType LINE_COMMENT = new SlangTokenType("LINE_COMMENT");
    IElementType BLOCK_COMMENT = new SlangTokenType("BLOCK_COMMENT");
    IElementType OPERATION = new SlangTokenType("OPERATION");
    IElementType PARENTHESES = new SlangTokenType("PARENTHESES");
    IElementType BRACES = new SlangTokenType("BRACES");
    IElementType BRACKETS = new SlangTokenType("BRACKETS");
    IElementType SEMICOLON = new SlangTokenType("SEMICOLON");
    IElementType COMMA = new SlangTokenType("COMMA");
    IElementType DOT = new SlangTokenType("DOT");

    TokenSet WHITE_SPACES = TokenSet.create(TokenType.WHITE_SPACE);
    TokenSet COMMENTS = TokenSet.create(LINE_COMMENT, BLOCK_COMMENT);
    TokenSet STRINGS = TokenSet.create(STRING);
}
