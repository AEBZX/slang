import {Factory, SAsmASTFactory} from '../../model'
import {location} from '../../utils/location'
import {
    AddrOfOperand,
    AllocOperand,
    BinaryOperand,
    BitNotOperand,
    BooleanLiteralOperand,
    CallOperand,
    DerefOfOperand,
    IdentifierOperand,
    IndexOperand,
    IntGetOperand,
    LiteralOperand,
    MemberOperand,
    MinusOperand,
    NotOperand,
    NullLiteralOperand,
    NumberLiteralOperand,
    OutOperand,
    PlusOperand,
    PopOperand,
    PostDecOperand,
    PostIncOperand,
    PreDecOperand,
    PreIncOperand,
    StringLiteralOperand,
    TypeCastOperand
} from '../../../ast/sasm/operand'
import {generate, has_child, token_get} from '../util'
import {Operand, Type} from '../../../ast/decl'
import {DoParamData} from './shared'
import {DoGenericData} from '../shared'

const NumberLiteralFactory:SAsmASTFactory=(data, logger, build)=>{
    return new NumberLiteralOperand(location(data),data?.data?.value!)
}
const StringLiteralFactory:SAsmASTFactory=(data, logger, build)=>{
    return new StringLiteralOperand(location(data),JSON.parse(data?.data?.value!) as string)
}
const BooleanLiteralFactory:SAsmASTFactory=(data, logger, build)=>{
    return new BooleanLiteralOperand(location(data),data?.data?.value!)
}
const NullLiteralFactory:SAsmASTFactory=(data, logger, build)=>{
    return new NullLiteralOperand(location(data),'')
}
const IdentifierFactory:SAsmASTFactory=(data, logger, build)=>{
    return new IdentifierOperand(location(data),token_get(data, 'name')!)
}
const AddressFactory:SAsmASTFactory=(data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new AddrOfOperand(location(data),operand,operation)
}
const DerefOfFactory:SAsmASTFactory=(data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new DerefOfOperand(location(data),operand,operation)
}
const PlusFactory:SAsmASTFactory=(data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new PlusOperand(location(data),operand,operation)
}
const MinusFactory:SAsmASTFactory= (data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new MinusOperand(location(data),operand,operation)
}
const NotFactory:SAsmASTFactory= (data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new NotOperand(location(data),operand,operation)
}
const BitNotFactory:SAsmASTFactory= (data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new BitNotOperand(location(data),operand,operation)
}
const PostIncFactory:SAsmASTFactory= (data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new PostIncOperand(location(data),operand,operation)
}
const PostDecFactory:SAsmASTFactory= (data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new PostDecOperand(location(data),operand,operation)
}
const PreIncFactory:SAsmASTFactory= (data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new PreIncOperand(location(data),operand,operation)
}
const PreDecFactory:SAsmASTFactory= (data, logger, build)=>{
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const operation=!has_child(data,'no_operation')
    return new PreDecOperand(location(data),operand,operation)
}
const PopFactory:SAsmASTFactory= (data, logger, build)=> {
    return new PopOperand(location(data),false)
}
const OutFactory:SAsmASTFactory= (data, logger, build)=> {
    return new OutOperand(location(data),false)
}
const IntGetFactory:SAsmASTFactory= (data, logger, build)=> {
    return new IntGetOperand(location(data),false)
}
const AllocFactory:SAsmASTFactory= (data, logger, build)=> {
    const size=generate<LiteralOperand>(data,'size',build)!
    return new AllocOperand(location(data),size)
}
const CastFactory:SAsmASTFactory= (data, logger, build)=> {
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const type=generate<Type>(data,'type',build)!
    return new TypeCastOperand(location(data),operand,type)
}
const IndexFactory:SAsmASTFactory= (data, logger, build)=> {
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const index=generate<LiteralOperand>(data,'index',build)!
    const operation=!has_child(data,'no_operation')
    return new IndexOperand(location(data),operand,index,operation)
}
const MemberFactory:SAsmASTFactory= (data, logger, build)=> {
    const operand=generate<Operand>(data,'operand',build)!
    const name=token_get(data,'name')!
    return new MemberOperand(location(data),operand,name)
}
const CallFactory:SAsmASTFactory= (data, logger, build)=> {
    const operand=generate<LiteralOperand>(data,'operand',build)!
    const generic=DoGenericData(data,build)
    const param=DoParamData(data,build)
    const operation=!has_child(data,'no_operation')
    return new CallOperand(location(data),operand,generic,param,operation)
}
const BinaryFactory:SAsmASTFactory= (data, logger, build)=> {
    const left=generate<LiteralOperand>(data,'left',build)!
    const right=generate<LiteralOperand>(data,'right',build)!
    const op=token_get(data,'op')!
    const operation=!has_child(data,'no_operation')
    return new BinaryOperand(location(data),left,right,op,operation)
}
export function operand_factory_register(factory:Factory){
    return factory.Register('number',NumberLiteralFactory)
        .Register('string',StringLiteralFactory)
        .Register('boolean',BooleanLiteralFactory)
        .Register('null',NullLiteralFactory)
        .Register('identifier',IdentifierFactory)
        .Register('address',AddressFactory)
        .Register('deref',DerefOfFactory)
        .Register('plus',PlusFactory)
        .Register('minus',MinusFactory)
        .Register('not',NotFactory)
        .Register('bit_not',BitNotFactory)
        .Register('post_inc',PostIncFactory)
        .Register('post_dec',PostDecFactory)
        .Register('pre_inc',PreIncFactory)
        .Register('pre_dec',PreDecFactory)
        .Register('pop',PopFactory)
        .Register('out',OutFactory)
        .Register('int_get',IntGetFactory)
        .Register('alloc',AllocFactory)
        .Register('cast',CastFactory)
        .Register('index',IndexFactory)
        .Register('member',MemberFactory)
        .Register('call',CallFactory)
        .Register('binary',BinaryFactory)
}