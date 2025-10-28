#!/bin/bash

# Vercel Deployment Script for X402 Payment System
echo "🚀 Deploying X402 Payment System to Vercel..."

# Set Vercel token
export VERCEL_TOKEN="tvgLqAGdOJnxAPQdPOBSKl8J"

# Install Vercel CLI if not already installed
if ! command -v vercel &> /dev/null; then
    echo "📦 Installing Vercel CLI..."
    npm install -g vercel
fi

# Login to Vercel
echo "🔐 Logging in to Vercel..."
vercel login --token $VERCEL_TOKEN

# Deploy to production
echo "🌐 Deploying to production..."
vercel --prod --token $VERCEL_TOKEN --yes

echo "✅ Deployment completed!"
echo "🎉 Your X402 Payment System is now live!"

# Show deployment URL
echo "🔗 Deployment URL:"
vercel ls --token $VERCEL_TOKEN