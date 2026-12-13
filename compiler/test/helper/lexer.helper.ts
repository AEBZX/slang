import {TokenizerTool} from '../../src/lex/tokenizer/model'

export function tokenizer(code:string){
    return new TokenizerTool('test',code)
}