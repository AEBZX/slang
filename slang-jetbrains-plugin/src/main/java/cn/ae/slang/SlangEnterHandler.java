package cn.ae.slang;

import com.intellij.codeInsight.editorActions.enter.EnterHandlerDelegate;
import com.intellij.openapi.actionSystem.DataContext;
import com.intellij.openapi.editor.Document;
import com.intellij.openapi.editor.Editor;
import com.intellij.openapi.project.Project;
import com.intellij.openapi.util.TextRange;
import com.intellij.psi.PsiFile;
import org.jetbrains.annotations.NotNull;

public class SlangEnterHandler implements EnterHandlerDelegate {
    @Override
    public @NotNull Result postProcessEnter(@NotNull PsiFile file, @NotNull Editor editor,
                                            @NotNull DataContext dataContext) {
        if (!(file instanceof SlangFile)) return Result.Continue;
        Document document = editor.getDocument();
        int offset = editor.getCaretModel().getOffset();
        int line = document.getLineNumber(offset);
        if (line <= 0) return Result.Continue;
        if (SlangPsiUtil.insideCommentOrString(document.getText(), offset)) return Result.Continue;
        int lineStart = document.getLineStartOffset(line);
        String prefix = document.getText(new TextRange(lineStart, offset));
        if (!prefix.trim().isEmpty()) return Result.Continue;
        int previousStart = document.getLineStartOffset(line - 1);
        int previousEnd = document.getLineEndOffset(line - 1);
        String previous = document.getText(new TextRange(previousStart, previousEnd));
        int lineEnd = document.getLineEndOffset(line);
        String after = document.getText(new TextRange(offset, lineEnd));
        String unit = indentUnit(file.getProject(), file);
        SlangIndent.Target target = SlangIndent.compute(previous, after, unit);
        if (target.split()) {
            document.replaceString(lineStart, offset, target.inner());
            document.insertString(lineStart + target.inner().length(), "\n" + target.closing());
            editor.getCaretModel().moveToOffset(lineStart + target.inner().length());
            return Result.Continue;
        }
        if (!target.inner().equals(prefix)) {
            document.replaceString(lineStart, offset, target.inner());
            editor.getCaretModel().moveToOffset(lineStart + target.inner().length());
        }
        return Result.Continue;
    }

    private static String indentUnit(Project project, PsiFile file) {
        try {
            var options = com.intellij.application.options.CodeStyle.getSettings(project)
                    .getIndentOptions(file.getFileType());
            if (options == null) return "    ";
            return options.USE_TAB_CHARACTER ? "\t" : " ".repeat(Math.max(1, options.INDENT_SIZE));
        } catch (Exception e) {
            return "    ";
        }
    }
}
