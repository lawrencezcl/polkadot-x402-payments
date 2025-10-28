# X402 Machine Payment System on Polkadot

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Polkadot](https://img.shields.io/badge/Built%20for-Polkadot-FF6B9D.svg)](https://polkadot.network/)
[![Supabase](https://img.shields.io/badge/Backend-Supabase-3ECF8E.svg)](https://supabase.com/)
[![React](https://img.shields.io/badge/Frontend-React-61DAFB.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC.svg)](https://www.typescriptlang.org/)

A comprehensive machine-to-machine payment system built on Polkadot using the X402 protocol. This system enables AI agents, IoT devices, and other autonomous systems to perform secure, instant payments without human intervention.

## 🌟 Features

### Core Capabilities
- **X402 Protocol Implementation**: HTTP 402 status code-based payment processing
- **Machine-to-Machine Payments**: Autonomous payment processing for AI agents and IoT devices
- **Cross-Chain Support**: Polkadot ecosystem integration with XCM messaging
- **Real-Time Processing**: Instant payment verification and settlement
- **Stablecoin Integration**: USDC and other stablecoin payment support
- **Zero Gas Fees**: Cost-effective payment processing on Polkadot
- **Multi-Chain Bridging**: Support for Ethereum and other EVM chains

### Technical Highlights
- **Supabase Backend**: Robust database, authentication, and storage infrastructure
- **React Frontend**: Modern, responsive dashboard for payment monitoring
- **Edge Functions**: Serverless payment processing and validation
- **Cross-Chain Messaging**: XCM protocol for seamless multi-chain operations
- **Security First**: Comprehensive security measures and audit trails
- **Scalable Architecture**: Built to handle enterprise-level transaction volumes

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm/yarn
- Supabase account and project
- Polkadot/Substrate development environment
- Git

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/your-username/polkadot-x402-payments.git
cd polkadot-x402-payments
```

2. **Install dependencies**
```bash
npm install
# or
yarn install
```

3. **Environment setup**
```bash
cp .env.example .env.local
```

Configure your environment variables:
```env
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# Polkadot Configuration
POLKADOT_RPC_URL=ws://localhost:9944
POLKADOT_PRIVATE_KEY=your_private_key

# X402 Protocol Configuration
X402_CONTRACT_ADDRESS=your_contract_address
USDC_TOKEN_ADDRESS=0xA0b86a33E6441B7b9B6a5bCEe1C8B6c5c8b5d6F1

# Vercel Configuration (for deployment)
VERCEL_TOKEN=your_vercel_token
```

4. **Database setup**
```bash
# Run Supabase migrations
supabase db push

# Seed initial data
npm run seed
```

5. **Start development server**
```bash
npm run dev
```

Visit `http://localhost:3000` to see the application.

## 🏗️ Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    X402 Payment System                       │
├─────────────────────────────────────────────────────────────┤
│  Frontend Layer (React/TypeScript)                          │
│  ├── Payment Dashboard    ├── IoT Interface    ├── AI Agent │
├─────────────────────────────────────────────────────────────┤
│  API Gateway Layer                                          │
│  ├── HTTP 402 Handler   ├── Payment Validator   ├── Auth    │
├─────────────────────────────────────────────────────────────┤
│  Backend Services (Supabase)                                │
│  ├── Database          ├── Edge Functions    ├── Storage    │
├─────────────────────────────────────────────────────────────┤
│  Blockchain Layer (Polkadot)                                │
│  ├── X402 Contracts    ├── XCM Messaging    ├── Cross-Chain │
└─────────────────────────────────────────────────────────────┘
```

### Key Components

#### 1. Frontend (React/TypeScript)
- **Payment Dashboard**: Real-time payment monitoring and management
- **IoT Device Interface**: Device registration and payment configuration
- **AI Agent Integration**: API for autonomous payment processing
- **Analytics Dashboard**: Transaction analytics and reporting

#### 2. Backend (Supabase)
- **Database Schema**: Payment records, user accounts, transaction logs
- **Edge Functions**: Payment processing, validation, and blockchain integration
- **Storage**: Payment proofs, receipts, and audit trails
- **Authentication**: Machine-to-machine authentication system

#### 3. Blockchain Layer (Polkadot)
- **X402 Contracts**: Smart contracts for payment processing
- **XCM Messaging**: Cross-consensus messaging for multi-chain operations
- **Cross-Chain Bridges**: Integration with Ethereum and other chains

## 📊 Database Schema

### Core Tables

#### payments
```sql
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_hash TEXT NOT NULL,
    payer_address TEXT NOT NULL,
    payee_address TEXT NOT NULL,
    amount DECIMAL(20,8) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USDC',
    resource_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB
);
```

#### machines
```sql
CREATE TABLE machines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    machine_id TEXT UNIQUE NOT NULL,
    public_key TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    owner_address TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB
);
```

#### payment_requests
```sql
CREATE TABLE payment_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    machine_id UUID REFERENCES machines(id),
    resource_id TEXT NOT NULL,
    amount DECIMAL(20,8) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USDC',
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB
);
```

## 🔧 API Reference

### X402 Payment Endpoint

```typescript
// POST /api/x402/payment
interface PaymentRequest {
    payer_address: string;
    payee_address: string;
    amount: string;
    currency: string;
    resource_id: string;
    signature: string;
    timestamp: number;
}

interface PaymentResponse {
    transaction_hash: string;
    status: 'pending' | 'confirmed' | 'failed';
    confirmations: number;
}
```

### Machine Registration

```typescript
// POST /api/machines/register
interface MachineRegistration {
    machine_id: string;
    public_key: string;
    name: string;
    type: 'iot' | 'ai_agent' | 'service';
    metadata?: Record<string, any>;
}
```

### Payment Verification

```typescript
// GET /api/payments/:transaction_hash
interface PaymentVerification {
    transaction_hash: string;
    status: 'pending' | 'confirmed' | 'failed';
    confirmations: number;
    block_number: number;
    gas_used: string;
    logs: Array<{
        address: string;
        topics: string[];
        data: string;
    }>;
}
```

## 🔐 Security

### Authentication & Authorization
- **Machine Authentication**: Public/private key pair authentication
- **API Key Management**: Secure API key rotation and management
- **Role-Based Access**: Fine-grained permissions for different machine types
- **Rate Limiting**: Protection against DDoS and abuse

### Payment Security
- **Digital Signatures**: All payments require valid digital signatures
- **Nonce Validation**: Prevention of replay attacks
- **Amount Validation**: Strict validation of payment amounts
- **Audit Trails**: Comprehensive logging of all payment operations

### Smart Contract Security
- **Reentrancy Protection**: Guards against reentrancy attacks
- **Access Controls**: Proper access control mechanisms
- **Emergency Pause**: Ability to pause contract in emergency situations
- **Upgrade Mechanisms**: Safe contract upgrade procedures

## 🚀 Deployment

### Vercel Deployment

1. **Install Vercel CLI**
```bash
npm i -g vercel
```

2. **Login to Vercel**
```bash
vercel login
```

3. **Deploy to production**
```bash
vercel --prod
```

### Docker Deployment

```bash
# Build the image
docker build -t polkadot-x402-payments .

# Run the container
docker run -p 3000:3000 polkadot-x402-payments
```

### Environment Variables

Production environment variables:
```env
NODE_ENV=production
NEXT_PUBLIC_SUPABASE_URL=production_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=production_anon_key
SUPABASE_SERVICE_ROLE_KEY=production_service_role_key
POLKADOT_RPC_URL=wss://polkadot-rpc.polkadot.io
VERCEL_URL=your-app.vercel.app
```

## 🧪 Testing

### Unit Tests
```bash
npm run test
```

### Integration Tests
```bash
npm run test:integration
```

### End-to-End Tests
```bash
npm run test:e2e
```

### Load Testing
```bash
npm run test:load
```

### Test Coverage
```bash
npm run test:coverage
```

## 📈 Monitoring & Analytics

### Key Metrics
- **Payment Success Rate**: Percentage of successful payments
- **Average Transaction Time**: Time from initiation to confirmation
- **Throughput**: Payments processed per second
- **Error Rate**: Failed transactions percentage
- **Gas Usage**: Average gas consumption per transaction

### Monitoring Dashboard
Access real-time metrics at `/dashboard/metrics`

### Alerting
Configure alerts for:
- Payment failure rates > 5%
- Transaction time > 30 seconds
- System downtime > 1 minute
- Unusual payment patterns

## 🤝 Contributing

### Development Setup
1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Make your changes and add tests
4. Run tests: `npm test`
5. Commit your changes: `git commit -m 'Add amazing feature'`
6. Push to the branch: `git push origin feature/amazing-feature`
7. Open a Pull Request

### Code Style
- Use TypeScript for all new code
- Follow ESLint configuration
- Use Prettier for code formatting
- Write comprehensive tests
- Document all public APIs

### Pull Request Process
1. Update README.md with details of changes
2. Add tests for new functionality
3. Ensure all tests pass
4. Update version numbers in package.json
5. Get approval from code reviewers

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Coinbase](https://coinbase.com) for the X402 protocol specification
- [Polkadot](https://polkadot.network) for the blockchain infrastructure
- [Supabase](https://supabase.com) for the backend services
- [Vercel](https://vercel.com) for deployment and hosting
- The Polkadot and Web3 community for their continuous support

## 📞 Support

### Documentation
- [API Documentation](docs/api.md)
- [Deployment Guide](docs/deployment.md)
- [Troubleshooting](docs/troubleshooting.md)

### Community
- [Discord](https://discord.gg/polkadot-x402)
- [Telegram](https://t.me/polkadot_x402)
- [Twitter](https://twitter.com/polkadot_x402)

### Issues
For bug reports and feature requests, please use the [GitHub Issues](https://github.com/your-username/polkadot-x402-payments/issues) page.

## 🗺️ Roadmap

### Phase 1 (Current)
- [x] X402 protocol implementation
- [x] Basic payment processing
- [x] Supabase backend integration
- [x] React frontend dashboard

### Phase 2 (Q1 2025)
- [ ] Advanced IoT device integration
- [ ] AI agent payment APIs
- [ ] Cross-chain bridge implementation
- [ ] Enhanced security features

### Phase 3 (Q2 2025)
- [ ] Mobile application
- [ ] Advanced analytics
- [ ] Machine learning fraud detection
- [ ] Enterprise features

### Phase 4 (Q3 2025)
- [ ] Multi-signature payments
- [ ] Advanced smart contracts
- [ ] Regulatory compliance features
- [ ] Global deployment

---

**Built with ❤️ by the MiniMax Agent Team**

*Enabling the future of machine-to-machine payments on Polkadot*