import {describe,it,expect} from 'vitest';
import {parseCommand} from './commands';
describe('command validation',()=>{
 it('accepts valid move',()=>expect(parseCommand({kind:'move',revision:2,action:{kind:'two',action:{kind:'play',index:0}}})).toEqual({kind:'move',revision:2,action:{kind:'two',action:{kind:'play',index:0}}}));
 it('rejects invalid revisions',()=>{for(const revision of [-1,1.5,'1',null])expect(()=>parseCommand({kind:'move',revision,action:{kind:'challenge'}})).toThrow();});
 it('rejects malformed roster',()=>expect(()=>parseCommand({kind:'roster',seats:[{id:'a',bot:'false'}]})).toThrow());
 it('rejects invalid timer and format',()=>{expect(()=>parseCommand({kind:'start',timer:5})).toThrow();expect(()=>parseCommand({kind:'reset',format:5})).toThrow();});
 it('rejects unknown actions and invalid indices',()=>{expect(()=>parseCommand({kind:'move',revision:0,action:{kind:'hack'}})).toThrow();expect(()=>parseCommand({kind:'move',revision:0,action:{kind:'two',action:{kind:'play',index:36}}})).toThrow();});
 it('discards client supplied identity and extra fields',()=>expect(parseCommand({kind:'view',id:'admin',actor:0})).toEqual({kind:'view'}));
});
