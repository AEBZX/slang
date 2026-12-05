package cn.ae.slang;

import com.intellij.psi.tree.IElementType;
import org.jetbrains.annotations.NotNull;

public class SlangTokenType extends IElementType {
    public SlangTokenType(@NotNull String debugName) {
        super(debugName, Slang.INSTANCE);
    }
}
