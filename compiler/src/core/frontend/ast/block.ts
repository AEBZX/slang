import { SourceLocation } from '../../infrastructure/logger'
import {ASTNode, Type} from './decl'

export class Link implements ASTNode{
    location: SourceLocation
    type: Type | null
    constructor(location: SourceLocation) {
        this.location = location
        this.type = null
    }
}