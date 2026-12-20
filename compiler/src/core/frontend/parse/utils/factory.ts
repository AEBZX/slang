import {ASTFactory, Factory, MatchResult, SlangASTFactory} from '../model'
import {ParseLogger} from './logger'
import {ASTNode, SlangASTNode} from '../../ast/decl'

export class SlangFactory implements Factory{
    private readonly logger:ParseLogger
    private entry:SlangASTFactory|null=null
    private build:Map<string,SlangASTFactory>
    constructor() {
        this.logger=new ParseLogger()
        this.build=new Map<string,SlangASTFactory>()
        this.logger=new ParseLogger()
    }
    EntrySet(factory:SlangASTFactory):SlangFactory{
        this.entry=factory
        return this
    }
    Register(name:string,factory:SlangASTFactory):SlangFactory{
        this.build.set(name,factory)
        return this
    }
    Build(data:MatchResult):SlangASTNode|null{
        if(this.entry==null){
            this.logger.error('没有注册入口')
            this.logger.flush()
            return null
        }
        const build=(result:MatchResult)=>{
            if(result==null)return null
            const factory:SlangASTFactory | undefined=this.build.get(result?.name)
            if(factory==undefined)
                return null
            return factory(result,this.logger,build)
        }
        return this.entry(data,this.logger,build)
    }
}