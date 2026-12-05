package cn.ae.slang;

import com.intellij.openapi.editor.DefaultLanguageHighlighterColors;
import com.intellij.openapi.editor.colors.TextAttributesKey;

public interface SlangTextAttributes {
    TextAttributesKey KEYWORD = TextAttributesKey.createTextAttributesKey(
            "SLANG_KEYWORD", DefaultLanguageHighlighterColors.KEYWORD);
    TextAttributesKey NUMBER = TextAttributesKey.createTextAttributesKey(
            "SLANG_NUMBER", DefaultLanguageHighlighterColors.NUMBER);
    TextAttributesKey STRING = TextAttributesKey.createTextAttributesKey(
            "SLANG_STRING", DefaultLanguageHighlighterColors.STRING);
    TextAttributesKey LINE_COMMENT = TextAttributesKey.createTextAttributesKey(
            "SLANG_LINE_COMMENT", DefaultLanguageHighlighterColors.LINE_COMMENT);
    TextAttributesKey BLOCK_COMMENT = TextAttributesKey.createTextAttributesKey(
            "SLANG_BLOCK_COMMENT", DefaultLanguageHighlighterColors.BLOCK_COMMENT);
    TextAttributesKey OPERATION = TextAttributesKey.createTextAttributesKey(
            "SLANG_OPERATION", DefaultLanguageHighlighterColors.OPERATION_SIGN);
    TextAttributesKey PARENTHESES = TextAttributesKey.createTextAttributesKey(
            "SLANG_PARENTHESES", DefaultLanguageHighlighterColors.PARENTHESES);
    TextAttributesKey BRACES = TextAttributesKey.createTextAttributesKey(
            "SLANG_BRACES", DefaultLanguageHighlighterColors.BRACES);
    TextAttributesKey BRACKETS = TextAttributesKey.createTextAttributesKey(
            "SLANG_BRACKETS", DefaultLanguageHighlighterColors.BRACKETS);
    TextAttributesKey FUNCTION = TextAttributesKey.createTextAttributesKey(
            "SLANG_FUNCTION", DefaultLanguageHighlighterColors.FUNCTION_DECLARATION);
    TextAttributesKey CLASS = TextAttributesKey.createTextAttributesKey(
            "SLANG_CLASS", DefaultLanguageHighlighterColors.CLASS_NAME);
    TextAttributesKey VARIABLE = TextAttributesKey.createTextAttributesKey(
            "SLANG_VARIABLE", DefaultLanguageHighlighterColors.LOCAL_VARIABLE);
    TextAttributesKey PARAMETER = TextAttributesKey.createTextAttributesKey(
            "SLANG_PARAMETER", DefaultLanguageHighlighterColors.PARAMETER);
    TextAttributesKey MODULE = TextAttributesKey.createTextAttributesKey(
            "SLANG_MODULE", DefaultLanguageHighlighterColors.CLASS_NAME);
}
