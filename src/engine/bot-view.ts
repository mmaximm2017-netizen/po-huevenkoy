import type {Game} from './game';
import type {Observation} from './bot';
export function observe(g:Game,actor:number):Observation|null{
 if(!Number.isInteger(actor)||actor<0||actor>=g.count)throw Error('Invalid actor');
 if(g.mode==='finished')return null;
 const base={actor,count:g.count,revision:g.revision};
 if(g.mode==='penalty'){
  const p=g.state,h=p.phase===1?p.state.stacks:p.state.hands;
  return structuredClone({...base,phase:'penalty' as const,turn:p.penalty.offender,own:h[actor],sizes:h.map(x=>x.length),awaiting:p.penalty.awaiting.includes(actor),offender:p.penalty.offender});
 }
 if(g.mode==='one'){
  const s=g.state;
  return structuredClone({...base,phase:1 as const,turn:s.finalRecipient!==null?s.stacks.findIndex(h=>h.length):s.turn,own:s.stacks[actor].slice(-1),tops:s.stacks.map(h=>h.at(-1)??null),sizes:s.stacks.map(h=>h.length),deckCount:s.deck.length,held:s.held,last:s.last?{actor:s.last.actor,suspicion:0.08}:undefined});
 }
 const s=g.state;
 return structuredClone({...base,phase:2 as const,turn:s.turn,own:s.hands[actor],sizes:s.hands.map(h=>h.length),table:s.table,trump:s.trump,pendingDiscard:s.pendingDiscard,pendingDefeat:s.pendingDefeat,last:g.previous?.last?{actor:g.previous.last.actor,suspicion:0.08}:s.last?{actor:s.last.actor,suspicion:0.08}:undefined});
}
