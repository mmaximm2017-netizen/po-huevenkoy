import {OfflineRuntime,LocalStorage} from './runtime';
export class OfflineTransport {
 readyState=1;
 onmessage:((e:{data:string})=>void)|null=null;
 private runtime=new OfflineRuntime(new LocalStorage(localStorage));
 private busy=false;
 private timer:number;
 private emit(m:unknown){this.onmessage?.({data:JSON.stringify(m)});}
 private error(){this.emit({type:'error'});}
 constructor(){
  void this.runtime.suspend().then(()=>this.runtime.state()).then(m=>this.emit(m)).catch(()=>this.error());
  this.timer=window.setInterval(()=>{if(document.hidden||this.busy)return;this.busy=true;void this.runtime.advance().then(m=>{if(m)this.emit(m);}).catch(()=>this.error()).finally(()=>{this.busy=false;});},200);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)void this.runtime.suspend().catch(()=>this.error());else void this.runtime.state().then(m=>this.emit(m)).catch(()=>this.error());});
 }
 send(raw:string){void this.runtime.command(JSON.parse(raw)).then(m=>this.emit(m)).catch(()=>this.error());}
 close(){clearInterval(this.timer);this.readyState=3;}
}
