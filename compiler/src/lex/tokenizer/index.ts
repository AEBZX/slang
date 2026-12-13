import {lexer} from './lexer'

export default {
    slang(filename:string,code:string){
        return lexer('slang',filename,code)
    },
    sasm(filename:string,code:string){
        return lexer('sasm',filename,code)
    }
}