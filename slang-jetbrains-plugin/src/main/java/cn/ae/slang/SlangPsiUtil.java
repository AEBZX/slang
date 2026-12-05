package cn.ae.slang;

import com.intellij.psi.PsiFile;

final class SlangPsiUtil {
    static boolean insideCommentOrString(PsiFile file, int offset) {
        return insideCommentOrString(file.getText(), offset);
    }

    static boolean insideCommentOrString(CharSequence text, int offset) {
        int limit = Math.max(0, Math.min(offset, text.length()));
        SlangLexer lexer = new SlangLexer();
        lexer.start(text, 0, text.length(), 0);
        while (lexer.getTokenType() != null) {
            if (lexer.getTokenEnd() > limit) {
                return SlangTokenTypes.COMMENTS.contains(lexer.getTokenType())
                        || SlangTokenTypes.STRINGS.contains(lexer.getTokenType());
            }
            lexer.advance();
        }
        return false;
    }

    private SlangPsiUtil() {
    }
}
