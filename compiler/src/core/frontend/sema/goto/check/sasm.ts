import {Zone} from '../../../ast/decl'
import {Sema} from '../../model'
import {GotoStmt} from '../../../ast/slang/stmt'
import {JmpCommand, JzCommand} from '../../../ast/sasm/command'

export function SAsmCheck(node:Zone[],tool:Sema){
    for(const item of node)
        for(const command of item.command){
            if(command instanceof JmpCommand)
                if(tool.label.lookup(command.label)==null)
                    tool.logger.auto({message:`${command.label}不存在`,location:command.location,level:'error'})
            if(command instanceof JzCommand){
                if(tool.label.lookup(command.true_goto)==null)
                    tool.logger.auto({message:`${command.true_goto}不存在`,location:command.location,level:'error'})
                if(tool.label.lookup(command.false_goto)==null)
                    tool.logger.auto({message:`${command.false_goto}不存在`,location:command.location,level:'error'})
            }
        }
}