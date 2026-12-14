const retry=document.getElementById('retry')!
retry.onclick=()=>location.reload()

// WebGL creation can fail during module initialization, before the game loop.
import('./main').catch(error=>{
  console.error(error)
  document.getElementById('status')!.textContent='Couldn’t start KL Midnight. Check WebGL 2 support and try again.'
  retry.hidden=false
})
