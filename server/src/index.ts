import { config } from './config'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import helmet from 'helmet'
import { Prisma } from '@prisma/client'
import { prisma } from './db'
import { HttpError } from './lib/errors'
import { authRouter } from './routes/auth'
import { debtorsRouter } from './routes/debtors'
import { productsRouter } from './routes/products'
import { reportsRouter } from './routes/reports'
import { transactionsRouter } from './routes/transactions'

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: config.frontendOrigin,
    credentials: true,
  })
)
app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ status: 'ok', database: 'connected' })
  } catch {
    res.status(503).json({ status: 'error', database: 'disconnected' })
  }
})

app.use('/api/auth', authRouter)
app.use('/api/products', productsRouter)
app.use('/api/debtors', debtorsRouter)
app.use('/api/transactions', transactionsRouter)
app.use('/api/reports', reportsRouter)

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Endpoint tidak ditemukan.' })
})

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message })
    return
  }

  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({ error: 'Format JSON tidak valid.' })
    return
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ error: 'Data sudah digunakan.' })
      return
    }
    if (err.code === 'P2003') {
      res.status(409).json({ error: 'Data masih terhubung dengan catatan lain.' })
      return
    }
    if (err.code === 'P2025') {
      res.status(404).json({ error: 'Data tidak ditemukan.' })
      return
    }
  }

  console.error(err)
  res.status(500).json({ error: 'Terjadi kesalahan pada server.' })
})

app.listen(config.port, config.host, () => {
  console.log(`Kasir Warung API berjalan di http://${config.host}:${config.port}`)
})