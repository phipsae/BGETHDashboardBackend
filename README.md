# BGETH Dashboard Backend

TypeScript backend for ETH data - provides real-time ETH price from Uniswap V2 and gas prices directly from Ethereum nodes.

## Features

- **ETH Price**: Fetched from Uniswap V2 ETH/DAI pool reserves
- **Gas Price**: Direct RPC calls for legacy and EIP-1559 gas prices
- **Caching**: 10-second cache to reduce RPC calls
- **Railway-ready**: Configured for easy Railway deployment

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /health` | Health check |
| `GET /api/eth-price` | ETH price in USD (from DAI) |
| `GET /api/gas-price` | Current gas prices (legacy + EIP-1559) |
| `GET /api/eth-data` | Combined ETH price and gas data |

### Example Responses

**GET /api/eth-price**
```json
{
  "priceUSD": 3456.78,
  "reserve0": "123456789000000000000000000",
  "reserve1": "35678900000000000000000",
  "token0": "0x6b175474e89094c44da98b954eedeac495271d0f",
  "token1": "0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2",
  "pool": "0xa478c2975ab1ea89e8196811f51a7b7ade33eb11",
  "timestamp": 1699123456789,
  "cached": false
}
```

**GET /api/gas-price**
```json
{
  "gasPrice": "20000000000",
  "gasPriceGwei": 20,
  "maxFeePerGas": "45000000000",
  "maxFeePerGasGwei": 45,
  "maxPriorityFeePerGas": "1500000000",
  "maxPriorityFeePerGasGwei": 1.5,
  "baseFeePerGas": "15000000000",
  "baseFeePerGasGwei": 15,
  "timestamp": 1699123456789,
  "cached": false
}
```

## Local Development

```bash
# Install dependencies
npm install

# Run in development mode (with hot reload)
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `ETH_RPC_URL` | `https://eth.llamarpc.com` | Ethereum RPC endpoint |

## Deploy to Railway

### Option 1: One-Click Deploy

1. Push this repo to GitHub
2. Go to [railway.app](https://railway.app)
3. Click "New Project" → "Deploy from GitHub repo"
4. Select your repository
5. Railway will auto-detect the Dockerfile and deploy

### Option 2: Railway CLI

```bash
# Install Railway CLI
npm i -g @railway/cli

# Login
railway login

# Create new project and deploy
railway init
railway up
```

### Environment Variables on Railway

Set these in your Railway project settings:

- `ETH_RPC_URL`: Your Ethereum RPC endpoint (optional, defaults to llamarpc)

Railway automatically sets `PORT`.

## Using with Swift

Example Swift code to fetch ETH data:

```swift
import Foundation

struct EthPriceResponse: Codable {
    let priceUSD: Double
    let timestamp: Int
    let cached: Bool
}

struct GasPriceResponse: Codable {
    let gasPriceGwei: Double
    let baseFeePerGasGwei: Double?
    let maxPriorityFeePerGasGwei: Double?
    let timestamp: Int
    let cached: Bool
}

class ETHDataService {
    let baseURL: String

    init(baseURL: String) {
        self.baseURL = baseURL
    }

    func fetchEthPrice() async throws -> EthPriceResponse {
        let url = URL(string: "\(baseURL)/api/eth-price")!
        let (data, _) = try await URLSession.shared.data(from: url)
        return try JSONDecoder().decode(EthPriceResponse.self, from: data)
    }

    func fetchGasPrice() async throws -> GasPriceResponse {
        let url = URL(string: "\(baseURL)/api/gas-price")!
        let (data, _) = try await URLSession.shared.data(from: url)
        return try JSONDecoder().decode(GasPriceResponse.self, from: data)
    }
}

// Usage
let service = ETHDataService(baseURL: "https://your-app.railway.app")
let ethPrice = try await service.fetchEthPrice()
print("ETH Price: $\(ethPrice.priceUSD)")
```

## Tech Stack

- **Runtime**: Node.js 20
- **Framework**: Express
- **Ethereum**: viem
- **Language**: TypeScript
