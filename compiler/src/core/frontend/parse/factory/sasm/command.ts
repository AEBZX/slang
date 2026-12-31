import {Factory, MatchResult, SAsmASTFactory} from '../../model'
import {
    AssignCommand,
    AwaitCommand,
    DeclCommand,
    DeleteCommand,
    InCommand,
    IntCommand,
    IntSetCommand,
    JmpCommand,
    JzCommand,
    LockCommand,
    OperandCommand,
    PushCommand,
    RetCommand,
    UnlockCommand
} from '../../../ast/sasm/command'
import {child_get, generate, has_child, token_get} from '../util'
import {Operand, Type} from '../../../ast/decl'
import {location} from '../../utils/location'
import {LiteralOperand, NullLiteralOperand} from '../../../ast/sasm/operand'
import {AutoType} from '../../../ast/type'

const DeclFactory:SAsmASTFactory=(data, logger, build)=>{
    const type=generate<Type>(data,'type',build)!
    const operand_data=child_get<MatchResult>(data,'operand')
    const inner=child_get<MatchResult>(operand_data,'operand') ?? operand_data
    const operand=has_child(data,'operand')?
        build(inner) as LiteralOperand
        :new NullLiteralOperand(location(data),'')
    const name=token_get(data,'name')!
    const operation=!has_child(data,'no_operation')
    if(type instanceof AutoType&&operand instanceof NullLiteralOperand)
        logger.auto({
            level:'error',
            location:location(data),
            message:`变量${name}使用了auto类型,但是没初始化/赋值null,编译器无法占卜出你想要的类型`
        })
    return new DeclCommand(location(data),name,type,operand,operation)
}
const AssignFactory:SAsmASTFactory=(data, logger, build)=>{
    const left=generate<Operand>(data,'left',build)!
    const right=generate<Operand>(data,'right',build)!
    const operation=!has_child(data,'no_operation')
    return new AssignCommand(location(data),left,right,operation)
}
const OperandCommandFactory:SAsmASTFactory=(data, logger, build)=>{
    const operand=generate<Operand>(data,'operand',build)!
    return new OperandCommand(location(data),operand)
}
const RetFactory:SAsmASTFactory=(data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    return new RetCommand(location(data),operand)
}
const PushFactory:SAsmASTFactory=(data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    return new PushCommand(location(data),operand)
}
const LockFactory:SAsmASTFactory=(data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    return new LockCommand(location(data),operand)
}
const UnlockFactory:SAsmASTFactory=(data, logger, build)=>{
    return new UnlockCommand(location(data))
}
const IntFactory:SAsmASTFactory=(data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    return new IntCommand(location(data),operand)
}
const IntSetFactory:SAsmASTFactory=(data, logger, build)=>{
    const catch_=token_get(data,'catch')!
    return new IntSetCommand(location(data),catch_)
}
const JmpFactory:SAsmASTFactory=(data, logger, build)=>{
    const label=token_get(data,'label')!
    return new JmpCommand(location(data),label)
}
const JzFactory:SAsmASTFactory=(data,logger,build)=>{
    const cond=generate<LiteralOperand>(data,'cond',build)!
    const true_goto=token_get(data,'true')!
    const false_goto=token_get(data,'false')!
    return new JzCommand(location(data),cond,true_goto,false_goto)
}
const AwaitFactory:SAsmASTFactory=(data,logger,build)=>{
    const body=token_get(data,'body')!
    return new AwaitCommand(location(data),body)
}
const DeleteFactory:SAsmASTFactory=(data,logger,build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const size=generate<LiteralOperand>(data,'size',build)!
    return new DeleteCommand(location(data),operand,size)
}
const InFactory:SAsmASTFactory=(data,logger,build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    return new InCommand(location(data),operand)
}
export function command_factory_register(factory:Factory){
    return factory.Register('decl',DeclFactory)
        .Register('assign',AssignFactory)
        .Register('operand_command',OperandCommandFactory)
        .Register('ret',RetFactory)
        .Register('push',PushFactory)
        .Register('lock',LockFactory)
        .Register('unlock',UnlockFactory)
        .Register('int',IntFactory)
        .Register('int_set',IntSetFactory)
        .Register('jmp',JmpFactory)
        .Register('jz',JzFactory)
        .Register('await',AwaitFactory)
        .Register('delete',DeleteFactory)
        .Register('in',InFactory)
}