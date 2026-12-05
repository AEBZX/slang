package cn.ae.slang;

import com.intellij.lang.annotation.AnnotationHolder;
import com.intellij.lang.annotation.Annotator;
import com.intellij.lang.annotation.HighlightSeverity;
import com.intellij.openapi.editor.colors.TextAttributesKey;
import com.intellij.psi.PsiElement;
import com.intellij.psi.PsiFile;
import com.intellij.psi.tree.IElementType;
import org.jetbrains.annotations.NotNull;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class SlangAnnotator implements Annotator {
    @Override
    public void annotate(@NotNull PsiElement element, @NotNull AnnotationHolder holder) {
        PsiFile file = element.getContainingFile();
        if (!(file instanceof SlangFile)) return;
        if (element.getNode() == null) return;
        IElementType type = element.getNode().getElementType();
        if (type != SlangTokenTypes.IDENTIFIER) return;
        List<SlangCompilerService.Symbol> symbols = SlangCompilerService.cached(file.getText());
        if (symbols == null) {
            SlangCompilerService.request(file);
            return;
        }
        String name = element.getText();
        Map<String, String> kinds = new HashMap<>();
        for (SlangCompilerService.Symbol symbol : symbols) kinds.putIfAbsent(symbol.name(), symbol.kind());
        TextAttributesKey key = switch (kinds.getOrDefault(name, "")) {
            case "function" -> SlangTextAttributes.FUNCTION;
            case "class", "interface", "enum" -> SlangTextAttributes.CLASS;
            case "variable" -> SlangTextAttributes.VARIABLE;
            case "parameter" -> SlangTextAttributes.PARAMETER;
            case "module" -> SlangTextAttributes.MODULE;
            default -> null;
        };
        if (key == null) return;
        holder.newSilentAnnotation(HighlightSeverity.INFORMATION)
                .range(element)
                .textAttributes(key)
                .create();
    }
}
