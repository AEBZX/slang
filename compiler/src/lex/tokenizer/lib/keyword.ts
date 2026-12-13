import {Token, TokenizerTool, TokenType} from '../model'
import {matchStr} from '../util'
import {IDENTIFIER_REGEX} from './identifier'

const SLANG_KEYWORDS=[
    //修饰符
    'public','private','static',
    //控制流
    'if','else','for','switch','case','default','do','while','break','continue','return','goto','try','catch','finally','throw',
    'await',
    //分隔符
    '{','}','[',']','(',')',',',';',
    //运算符
    '+','-','*','/','=','%','&','|','^','~','!','<','>','?',':','new',
    //块
    'module','using','operation','cast','function','class','interface','enum','implement','extends',
    //命令
    'link','as','var',
    //类型,常量
    'number','boolean','void','true','false','null'
]
const SASM_KEYWORDS=[
    //数据移动
    'mov','ref','push','pop','offset_set','offset_get',
    //加减乘除乱七八糟运算
    'add','sub','mul','div','mod','and','or','xor','not','shl','shr',
    //控制流
    'jmp','call','thread','jz','cz','tz','ret','define',
    //原语
    'alloc','delete','in','out','int','int_register','int_get','lock','unlock',
    //注释
    '//','/*','*/'
]
function matchKeyword(keywords:string[],tool:TokenizerTool):Token|null{
    for(const keyword of keywords){
        if(matchStr(keyword,tool)&&!(tool.peek()!=null&&IDENTIFIER_REGEX.test(keyword+tool.peek())))return {
            type:TokenType.KEYWORD,
            value:keyword,
            location:{
                file:tool.file,
                line:[tool.line],
                text:tool.now_line()!
            }
        }
    }
    return null
}
export function matchSlangKeyword(tool:TokenizerTool):Token|null{
    return matchKeyword(SLANG_KEYWORDS,tool)
}
export function matchSAsmKeyword(tool:TokenizerTool):Token|null{
    return matchKeyword(SASM_KEYWORDS,tool)
}