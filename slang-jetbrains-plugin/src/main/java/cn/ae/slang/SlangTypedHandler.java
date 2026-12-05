package cn.ae.slang;

import com.intellij.codeInsight.editorActions.TypedHandlerDelegate;
import com.intellij.openapi.editor.Document;
import com.intellij.openapi.editor.Editor;
import com.intellij.openapi.project.Project;
import com.intellij.openapi.util.TextRange;
import com.intellij.psi.PsiFile;
import org.jetbrains.annotations.NotNull;

public class SlangTypedHandler extends TypedHandlerDelegate {
    private static final int INDENT = 4;

    @Override
    public @NotNull Result charTyped(char c, @NotNull Project project, @NotNull Editor editor, @NotNull PsiFile file) {
        if (!(file instanceof SlangFile)) return Result.CONTINUE;
        Document document = editor.getDocument();
        int caret = editor.getCaretModel().getOffset();
        if (c == '(' || c == '[' || c == '{') {
            if (SlangPsiUtil.insideCommentOrString(document.getText(), Math.max(0, caret - 1))) return Result.CONTINUE;
            if (caret < document.getTextLength()) {
                char next = document.getCharsSequence().charAt(caret);
                if (isIdentifierPart(next) || next == '"' || next == '\'' || next == '`') return Result.CONTINUE;
            }
            document.insertString(caret, String.valueOf(pairOf(c)));
            editor.getCaretModel().moveToOffset(caret);
            return Result.STOP;
        }
        if (c == '}' || c == ')' || c == ']') {
            int lineStart = document.getLineStartOffset(document.getLineNumber(Math.max(0, caret - 1)));
            if (caret - 1 > lineStart) {
                String before = document.getText(new TextRange(lineStart, caret - 1));
                if (before.trim().isEmpty() && before.length() >= INDENT) {
                    document.deleteString(lineStart, lineStart + INDENT);
                }
            }
        }
        return Result.CONTINUE;
    }

    private static char pairOf(char c) {
        if (c == '(') return ')';
        if (c == '[') return ']';
        return '}';
    }

    private static boolean isIdentifierPart(char c) {
        return c == '_' || c == '$' || Character.isLetterOrDigit(c);
    }
}
