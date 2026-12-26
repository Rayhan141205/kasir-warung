import { app } from './app'
import { config } from './config'

app.listen(config.port, config.host, () => {
  console.log(`Kasir Warung API berjalan di http://${config.host}:${config.port}`)
})
