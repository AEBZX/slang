package cn.ae.slang;

import com.intellij.openapi.editor.colors.TextAttributesKey;
import com.intellij.openapi.fileTypes.SyntaxHighlighter;
import com.intellij.openapi.options.colors.AttributesDescriptor;
import com.intellij.openapi.options.colors.ColorDescriptor;
import com.intellij.openapi.options.colors.ColorSettingsPage;
import org.jetbrains.annotations.NotNull;
import org.jetbrains.annotations.Nullable;

import javax.swing.Icon;
import java.util.Map;

public class SlangColorSettingsPage implements ColorSettingsPage {
    private static final AttributesDescriptor[] DESCRIPTORS = {
            new AttributesDescriptor("关键字", SlangTextAttributes.KEYWORD),
            new AttributesDescriptor("数字", SlangTextAttributes.NUMBER),
            new AttributesDescriptor("字符串", SlangTextAttributes.STRING),
            new AttributesDescriptor("行注释", SlangTextAttributes.LINE_COMMENT),
            new AttributesDescriptor("块注释", SlangTextAttributes.BLOCK_COMMENT),
            new AttributesDescriptor("运算符", SlangTextAttributes.OPERATION),
            new AttributesDescriptor("圆括号", SlangTextAttributes.PARENTHESES),
            new AttributesDescriptor("花括号", SlangTextAttributes.BRACES),
            new AttributesDescriptor("方括号", SlangTextAttributes.BRACKETS),
            new AttributesDescriptor("函数名", SlangTextAttributes.FUNCTION),
            new AttributesDescriptor("类/接口/枚举名", SlangTextAttributes.CLASS),
            new AttributesDescriptor("变量", SlangTextAttributes.VARIABLE),
            new AttributesDescriptor("参数", SlangTextAttributes.PARAMETER),
            new AttributesDescriptor("模块", SlangTextAttributes.MODULE)
    };

    private static final String DEMO_TEXT = """
            // Slang 示例
            point: class {
                unstatic x: number;
                unstatic y: number;

                unstatic constructor: void(x: number, y: number) {
                    this.x = x;
                    this.y = y;
                }

                unstatic sum: number() {
                    return this.x + this.y;
                }
            }

            app: module {
                main: void() {
                    var p: point = new point(1, 2);
                    if (p.sum() > 0) {
                        vm("in", 0, "ok", 0);
                    }
                }
            }
            """;

    @Override
    public @Nullable Icon getIcon() {
        return SlangIcon.FILE;
    }

    @Override
    public @NotNull SyntaxHighlighter getHighlighter() {
        return new SlangSyntaxHighlighter();
    }

    @Override
    public @NotNull String getDemoText() {
        return DEMO_TEXT;
    }

    @Override
    public @Nullable Map<String, TextAttributesKey> getAdditionalHighlightingTagToDescriptorMap() {
        return Map.of();
    }

    @Override
    public AttributesDescriptor @NotNull [] getAttributeDescriptors() {
        return DESCRIPTORS;
    }

    @Override
    public ColorDescriptor @NotNull [] getColorDescriptors() {
        return ColorDescriptor.EMPTY_ARRAY;
    }

    @Override
    public @NotNull String getDisplayName() {
        return "Slang";
    }
}
