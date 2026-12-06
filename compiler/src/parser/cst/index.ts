import block from './block'
import command from './command'
import expr from './expr'
import identifier from './identifier'

export default [...block,...command,...expr,...identifier]