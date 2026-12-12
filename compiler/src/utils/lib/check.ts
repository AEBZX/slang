import PeepholeTool, {init_peephole, PeepholeScope, PeepholeTree, process} from './tool'

export type check_visitor=(ast:PeepholeTree,scope:PeepholeScope,call:(ast:PeepholeTree,round:number,scope?:PeepholeScope)=>void)=>void
export default class Check extends PeepholeTool{
    ref:Map<number,Map<any,check_visitor>>
    create:init_peephole=null
    constructor(){
        super('check')
        this.ref=new Map()
    }
    use(data:[number,Map<any,check_visitor>]|init_peephole){
        if(Array.isArray(data)&&typeof data[0]=='number')
            this.ref.set(data[0],new Map(data[1]))
        else this.create=data as init_peephole
        return this
    }
    run(ast:PeepholeTree[]){
        let scope=this.create(ast)
        const rounds=[...this.ref.keys()].sort((a,b)=>a-b)
        const dispatch=(node:PeepholeTree,round:number,cur:PeepholeScope)=>{
            for(let [k,v] of (this.ref.get(round)??[]))
                if(node instanceof k)
                    v(node,cur,(child,r,explicit?)=>dispatch(child,r,explicit??cur))
        }
        for(let r of rounds)ast.forEach(node=>dispatch(node,r,scope))
        return scope
    }
}