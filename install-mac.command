#!/bin/bash

# LinkedIn Spy - Mac Installation Script
# Double-click this file to install

clear
echo "
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║            🕵️  LinkedIn Spy - Installation               ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
"

cd "$(dirname "$0")"

# Check for Node.js
echo "🔍 Checking for Node.js..."
if ! command -v node &> /dev/null; then
    echo ""
    echo "❌ Node.js is not installed!"
    echo ""
    echo "📥 Please install Node.js first:"
    echo "   1. Go to: https://nodejs.org"
    echo "   2. Download the LTS version"
    echo "   3. Install it"
    echo "   4. Run this script again"
    echo ""
    read -p "Press Enter to open nodejs.org..."
    open "https://nodejs.org"
    exit 1
fi

NODE_VERSION=$(node -v)
echo "✅ Node.js found: $NODE_VERSION"
echo ""

# Install dependencies
echo "📦 Installing dependencies (this may take a minute)..."
npm install --silent

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Installation complete!"
    echo ""
    echo "╔═══════════════════════════════════════════════════════════╗"
    echo "║                                                           ║"
    echo "║   🎉 LinkedIn Spy is ready!                              ║"
    echo "║                                                           ║"
    echo "║   To start: Double-click 'LinkedInSpy.command'           ║"
    echo "║                                                           ║"
    echo "╚═══════════════════════════════════════════════════════════╝"
    echo ""
else
    echo ""
    echo "❌ Installation failed. Please check for errors above."
    echo ""
fi

read -p "Press Enter to close..."
