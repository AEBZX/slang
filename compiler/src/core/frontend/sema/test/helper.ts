import {Modifier, SlangFile, Type} from '../../ast/decl'
import {AnyType, NumberType} from '../../ast/type'
import {Cast, Class, Enum, Function, Interface, Module, Operation, Using, Variable} from '../../ast/slang/block'
import {TEST_LOCATION, emptyBody, nullExpr} from '../utils/test/helper'

export function modifierOf(public_:boolean|null,static_:boolean|null):Modifier{
    return new Modifier(TEST_LOCATION,public_,static_)
}

export function functionOf(name:string,modifier:Modifier=modifierOf(true,true)):Function{
    return new Function(TEST_LOCATION,name,modifier,new Map(),new Map(),new AnyType(TEST_LOCATION),emptyBody())
}

export function variableOf(name:string,modifier:Modifier=modifierOf(true,true)):Variable{
    return new Variable(TEST_LOCATION,name,modifier,new NumberType(TEST_LOCATION),nullExpr())
}

export function enumOf(name:string,modifier:Modifier=modifierOf(true,null)):Enum{
    return new Enum(TEST_LOCATION,name,modifier,[name])
}

export function operationOf(name:string,modifier:Modifier=modifierOf(null,null)):Operation{
    return new Operation(TEST_LOCATION,name,modifier,'+',new Map(),new NumberType(TEST_LOCATION),emptyBody())
}

export function castOf(name:string,modifier:Modifier=modifierOf(null,null)):Cast{
    return new Cast(TEST_LOCATION,name,modifier,new Map(),new NumberType(TEST_LOCATION),emptyBody())
}

export function classOf(
    name:string,
    children:(Variable|Function|Operation|Cast)[]=[],
    modifier:Modifier=modifierOf(true,null)
):Class{
    return new Class(TEST_LOCATION,name,modifier,new Map(),children,new AnyType(TEST_LOCATION),new AnyType(TEST_LOCATION))
}

export function interfaceOf(
    name:string,
    children:(Variable|Function|Operation|Cast)[]=[],
    modifier:Modifier=modifierOf(true,null)
):Interface{
    return new Interface(TEST_LOCATION,name,modifier,new Map(),children)
}

export function usingOf(name:string):Using{
    return new Using(TEST_LOCATION,name,modifierOf(true,null),new NumberType(TEST_LOCATION),new Map<string,Type>())
}

export function moduleOf(name:string,children:Module['children']=[]):Module{
    return new Module(TEST_LOCATION,name,modifierOf(true,null),children)
}

export function slangFileOf(children:Module[]):SlangFile{
    return new SlangFile(TEST_LOCATION,'test.sl',[],children)
}
