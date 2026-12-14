type Voice='intro'|'payoff'
type Track=Voice|'score'

// Decode once per session. Only sync() starts sources, so a late network
// response always observes the current round, mute and pause state.
export class Soundtrack {
  private ctx:AudioContext
  private filter:BiquadFilterNode
  private music:GainNode
  private speech:GainNode
  private clips:Partial<Record<Track,AudioBuffer|null>>={}
  private score?:AudioBufferSourceNode
  private voice?:AudioBufferSourceNode
  private queue:Voice[]=[]
  private celebrated=false
  private loaded=false
  private station=0
  private paused=false
  private muted=false
  private active=false

  constructor(ctx:AudioContext,output:GainNode){
    this.ctx=ctx
    this.filter=ctx.createBiquadFilter()
    this.music=ctx.createGain()
    this.music.gain.value=0
    this.speech=ctx.createGain()
    // The mastered voice plays at unity over the ducked instrumental.
    this.speech.gain.value=1
    this.filter.connect(this.music).connect(output)
    this.speech.connect(output)
    this.tune(0)
  }
  private async load(track:Track){
    try{
      const res=await fetch('/'+track+'.mp3')
      if(!res.ok)throw Error()
      this.clips[track]=await this.ctx.decodeAudioData(await res.arrayBuffer())
    }catch{
      this.clips[track]=null
    }
    this.sync()
  }
  get fallback(){return this.active&&this.clips.score===null}
  start(){
    if(this.active)return
    this.active=true
    if(!this.muted)this.queue.push('intro')
    if(!this.loaded){
      this.loaded=true
      void this.load('score')
      void this.load('intro')
      void this.load('payoff')
    }
    this.sync()
  }
  payoff(){
    if(!this.active||this.celebrated||this.muted)return
    this.celebrated=true
    this.queue.push('payoff')
    this.sync()
  }
  reset(){
    this.active=this.celebrated=false
    this.score?.stop()
    this.score=undefined
    this.clearVoice()
  }
  private clearVoice(){
    this.queue=[]
    if(this.voice){
      this.voice.onended=null
      this.voice.stop()
      this.voice=undefined
    }
  }
  setPaused(value:boolean){
    this.paused=value
    this.sync()
  }
  setMuted(value:boolean){
    this.muted=value
    if(value)this.clearVoice()
    this.sync()
  }
  tune(station:number){
    this.station=station
    this.filter.type=station===2?'lowpass':'lowshelf'
    this.filter.gain.value=station===1?5:0
    this.filter.frequency.value=station===2?1800:160
    this.sync()
  }
  private sync(){
    if(!this.active||this.paused||this.muted)return
    if(!this.score&&this.clips.score){
      this.score=this.ctx.createBufferSource()
      this.score.buffer=this.clips.score
      this.score.loop=true
      this.score.connect(this.filter)
      this.score.start()
    }
    while(!this.voice&&this.queue.length){
      const clip=this.clips[this.queue[0]]
      if(clip===undefined)break
      this.queue.shift()
      if(!clip)continue
      const source=this.voice=this.ctx.createBufferSource()
      source.buffer=clip
      source.connect(this.speech)
      source.onended=()=>{
        if(this.voice!==source)return
        this.voice=undefined
        this.sync()
      }
      source.start()
    }
    const volume=this.station===3 ? 0 : this.voice ? .23 : .53
    this.music.gain.setTargetAtTime(volume,this.ctx.currentTime,.045)
  }
}
