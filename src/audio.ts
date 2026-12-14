import {Soundtrack} from './soundtrack'

export class Sound {
  private ctx?:AudioContext
  private master!:GainNode
  private motor!:OscillatorNode
  private motorGain!:GainNode
  private exhaust!:OscillatorNode
  private noise!:AudioBuffer
  private skid!:GainNode
  private wind!:GainNode
  private tracks?:Soundtrack
  private step=0
  private next=0
  private channel=0
  get station(){return this.channel}
  set station(value:number){
    this.channel=value
    this.tracks?.tune(value)
  }
  get unlocked(){return !!this.ctx}
  start(){this.tracks?.start()}
  payoff(){this.tracks?.payoff()}
  reset(){
    this.tracks?.reset()
    this.step=this.next=0
  }
  muted=false
  paused=false

  unlock(){
    if(document.hidden||this.paused)return
    if(!this.ctx){
      const ctx=this.ctx=new AudioContext()
      this.master=ctx.createGain()
      this.master.gain.value=this.muted?0:.38
      this.master.connect(ctx.destination)
      this.tracks=new Soundtrack(ctx,this.master)
      this.tracks.tune(this.station)
      this.tracks.setMuted(this.muted)
      this.motor=ctx.createOscillator();this.motor.type='sawtooth'
      this.exhaust=ctx.createOscillator();this.exhaust.type='triangle'
      this.motorGain=ctx.createGain();this.motorGain.gain.value=.095
      const filter=ctx.createBiquadFilter()
      filter.type='lowpass';filter.frequency.value=380
      this.motor.connect(filter);this.exhaust.connect(filter)
      filter.connect(this.motorGain).connect(this.master)
      this.motor.frequency.value=39;this.exhaust.frequency.value=80
      this.motor.start();this.exhaust.start()

      this.noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
      const samples=this.noise.getChannelData(0)
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
      const tires=ctx.createBufferSource()
      tires.buffer=this.noise;tires.loop=true
      const band=ctx.createBiquadFilter()
      band.type='bandpass';band.frequency.value=1220;band.Q.value=4
      this.skid=ctx.createGain();this.skid.gain.value=0
      tires.connect(band).connect(this.skid).connect(this.master);tires.start()
      const air=ctx.createBiquadFilter()
      air.type='bandpass';air.frequency.value=540;air.Q.value=.6
      this.wind=ctx.createGain();this.wind.gain.value=0
      tires.connect(air).connect(this.wind).connect(this.master)
    }
    if(this.ctx.state==='suspended'&&!this.paused)void this.ctx.resume()
  }
  pause(paused:boolean){
    this.paused=paused
    this.tracks?.setPaused(paused)
    if(!this.ctx)return
    if(paused)void this.ctx.suspend()
    else void this.ctx.resume()
  }
  toggle(){
    this.muted=!this.muted
    this.tracks?.setMuted(this.muted)
    if(this.ctx)this.master.gain.setTargetAtTime(this.muted?0:.38,this.ctx.currentTime,.016)
  }
  private tone(hz:number,length:number,amount:number,wave:OscillatorType,time:number,end?:number){
    const ctx=this.ctx!
    const osc=ctx.createOscillator(),vol=ctx.createGain()
    osc.type=wave;osc.frequency.setValueAtTime(hz,time)
    if(end)osc.frequency.exponentialRampToValueAtTime(end,time+length*.74)
    vol.gain.setValueAtTime(0,time)
    vol.gain.linearRampToValueAtTime(amount,time+.009)
    vol.gain.exponentialRampToValueAtTime(.0001,time+length)
    osc.connect(vol).connect(this.master)
    osc.start(time);osc.stop(time+length+.016)
  }
  private percussion(time:number,hz:number,volume:number,len:number){
    const ctx=this.ctx!,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
    filter.type='highpass';filter.frequency.value=hz
    src.buffer=this.noise
    gain.gain.setValueAtTime(volume,time);gain.gain.exponentialRampToValueAtTime(.001,time+len)
    src.connect(filter).connect(gain).connect(this.master)
    src.start(time);src.stop(time+len)
  }
  effect(s:'horn'|'toll'|'flash'|'pickup'|'crash'|'win'|'fail'|'jump'|'turbo'|'ring'|'roll'|'land'|'link'){
    if(!this.ctx||this.muted||this.paused)return
    const now=this.ctx.currentTime
    switch(s){
      case 'link':
        for(const [i,hz] of [554,740,988,1109].entries())this.tone(hz,.33,.2,'triangle',now+i*.067)
        break
      case 'ring':
        for(const [i,hz] of [740,1109,1480].entries())this.tone(hz,.32,.18,'sine',now+i*.048)
        break
      case 'roll':{
        const air=this.ctx.createBufferSource(),sweep=this.ctx.createBiquadFilter(),gain=this.ctx.createGain()
        air.buffer=this.noise
        sweep.type='bandpass'
        sweep.frequency.setValueAtTime(310,now)
        sweep.frequency.exponentialRampToValueAtTime(2700,now+.23)
        sweep.frequency.exponentialRampToValueAtTime(190,now+.65)
        gain.gain.setValueAtTime(.001,now)
        gain.gain.linearRampToValueAtTime(.51,now+.23)
        gain.gain.exponentialRampToValueAtTime(.001,now+.67)
        air.connect(sweep).connect(gain).connect(this.master)
        air.start(now);air.stop(now+.68)
        break
      }
      case 'land':
        this.tone(157,.32,.58,'sine',now,39)
        this.percussion(now,430,.23,.155)
        this.tone(554,.37,.12,'triangle',now+.07,740)
        break
      case 'horn':
        for(const hz of [378,478])this.tone(hz,.42,.164,'square',now,hz*.97)
        break
      case 'toll':
        this.tone(1820,.225,.43,'sine',now);break
      case 'flash':
        this.tone(1043,.067,.24,'sine',now);this.tone(1392,.121,.187,'sine',now+.073);break
      case 'pickup':
        this.tone(988,.192,.284,'sine',now);this.tone(1319,.31,.291,'sine',now+.08);break
      case 'win':
        for(const [i,f] of [523,659,784,1046,1319].entries())this.tone(f,.648,.251,'triangle',now+i*.097)
        break
      case 'fail':
        this.tone(353,.71,.25,'triangle',now,105);break
      case 'turbo':
        this.percussion(now,1920,.239,.957);this.tone(88,.709,.123,'sawtooth',now,901);break
      case 'jump':
        this.tone(302,.422,.108,'triangle',now,1024);break
      case 'crash':
        this.percussion(now,41,.473,.305);this.tone(131,.253,.34,'sine',now,39)
    }
  }

  private beat(t:number,i:number){
    const phonk=this.station===1,lofi=this.station===2
    const roots=phonk?[41,41,38,37]:lofi?[38,43,36,41]:[41,40,38,43]
    const bar=Math.floor(i/16)%4,sub=i%16
    const root=roots[bar]
    const freq=(m:number)=>440*Math.pow(2,(m-69)/12)
    const chord=phonk?[0,3,7,12]:[0,(bar===0||bar===3)?4:3,7,(bar===0?11:10)]
    const v=lofi?.77:1
    if(sub%4===0||sub===11)this.tone(146,.218,.435*v,'sine',t,39)
    if(sub%8===4)this.percussion(t,1230,.159*v,.171)
    if(sub%2===0||phonk)this.percussion(t,6200,.059*v,sub%4===2?.116:.053)
    if([0,3,7,10,12].includes(sub)){
      const midi=root+(sub===7?7:sub===3?12:0)
      this.tone(freq(midi),.421,.267,phonk?'triangle':'sine',t,phonk?freq(midi-2):undefined)
    }
    if(!phonk&&[0,6,11].includes(sub))
      chord.forEach((val,j)=>this.tone(freq(root+val+12),lofi?1.51:.586,.071*v,lofi?'sine':'triangle',t+j*.012))
    const pattern=phonk?[2,-1,3,0,-1,1,0,-1,2,3,2,-1,1,-1,0,1]:[2,-1,-1,3,1,-1,2,-1,-1,0,-1,-1,1,-1,3,-1]
    const ix=pattern[(sub+bar*2)%16]
    if(ix!==-1){
      const f=freq(root+24+chord[ix])
      this.tone(f,phonk?.179:.626,phonk?.065:.11*v,phonk?'square':'sine',t)
      this.tone(f*(phonk?1.45:2),.194,.05*v,'triangle',t)
    }
  }
  update(speed:number,slip:boolean,accelerate:boolean,boost:boolean,walking:boolean){
    if(!this.ctx||this.paused)return
    const t=this.ctx.currentTime,rpm=40+speed*1.37+speed%38*1.26+(boost?46:0)
    this.motor.frequency.setTargetAtTime(rpm,t,.059)
    this.exhaust.frequency.setTargetAtTime(rpm*2.012,t,.063)
    this.motorGain.gain.setTargetAtTime(walking?0:(accelerate?.205:.079)+(boost?.072:0),t,.081)
    this.skid.gain.setTargetAtTime(slip?.47:0,t,.044)
    this.wind.gain.setTargetAtTime(walking?0:.27*(speed/60)**2,t,.13)
    if(this.station===3||this.muted||!this.tracks?.fallback)return
    this.next=Math.max(t,this.next)
    while(this.next<t+.147){
      this.beat(this.next,this.step++)
      this.next+=15/[109,141,78][this.station]
    }
  }
}
