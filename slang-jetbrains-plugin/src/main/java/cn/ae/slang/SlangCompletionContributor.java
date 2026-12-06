package cn.ae.slang;

import com.intellij.codeInsight.completion.CompletionContributor;
import com.intellij.codeInsight.completion.CompletionParameters;
import com.intellij.codeInsight.completion.CompletionProvider;
import com.intellij.codeInsight.completion.CompletionResultSet;
import com.intellij.codeInsight.completion.CompletionType;
import com.intellij.codeInsight.lookup.LookupElementBuilder;
import com.intellij.patterns.PlatformPatterns;
import com.intellij.psi.PsiFile;
import com.intellij.util.ProcessingContext;
import org.jetbrains.annotations.NotNull;

public class SlangCompletionContributor extends CompletionContributor {
    public SlangCompletionContributor() {
        extend(CompletionType.BASIC, PlatformPatterns.psiElement(), new CompletionProvider<>() {
            @Override
            protected void addCompletions(@NotNull CompletionParameters parameters,
                                          @NotNull ProcessingContext context,
                                          @NotNull CompletionResultSet result) {
                PsiFile file = parameters.getPosition().getContainingFile();
                if (!file.getLanguage().isKindOf(Slang.INSTANCE)) return;
                if (SlangPsiUtil.insideCommentOrString(file, parameters.getPosition().getTextOffset())) return;
                java.util.Set<String> added = new java.util.HashSet<>();
                for (SlangCompilerService.Symbol symbol : SlangCompilerService.symbols(file.getProject(), file.getText())) {
                    if (!added.add(symbol.name())) continue;
                    LookupElementBuilder builder = LookupElementBuilder.create(symbol.name()).withTypeText(symbol.kind());
                    if (!symbol.detail().isEmpty()) builder = builder.withTailText(" " + symbol.detail(), true);
                    result.addElement(builder);
                }
                for (String word : SlangKeywords.WORDS) {
                    if (added.add(word)) result.addElement(LookupElementBuilder.create(word).withTypeText("keyword"));
                }
            }
        });
    }

}
