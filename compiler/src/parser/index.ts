import cst from './cst'
import ast from './ast'
import {Parser} from '../utils'

export default new Parser().use(cst).use(ast)