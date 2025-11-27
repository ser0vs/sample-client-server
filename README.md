# Refactored Client-Server

I created this small project to make sure the client-server interaction works properly. And yeah, if you read it, thanks for your attention! :)

## Features

- **Mock Ethereum Server**: Simulates a WebSocket JSON-RPC node on port `8546`.
- **Resilient Client**: Subscribes to contract events and handles incoming logs.
- **Event Simulation**: Broadcasts a fake `TestEvent` every 10 seconds.

## Prerequisites

- **Node.js**: v16+ recommended.
- **npm**: Included with Node.js.

## Installation & Setup

1.  **Install Dependencies**
    Navigate to the project root and install the necessary packages:
    ```bash
    npm install
    ```

2.  **Build TypeScript Sources**
    The client script imports logic from the `./dist` folder. You must compile the TypeScript source files before running the client:
    ```bash
    npx tsc
    ```
    *Note: This assumes your source files (e.g., `resilientEventListener.ts`) are available in the project.*

## Running the Application

Open two separate terminal windows to run the server and client simultaneously.

### Terminal 1: Start the Server
Start the mock Ethereum WebSocket server. This will listen for connections on `ws://localhost:8546`.

```bash
npm run start-server
```

**Expected Output:**
```text
Mock Ethereum WebSocket Server running at ws://localhost:8546
```

### Terminal 2: Start the Client
Start the client listener. This will connect to the local server and listen for the `TestEvent`.

```bash
npm run start-client
```

**Expected Output:**
```text
Connecting to WebSocket ws://localhost:8546
WebSocket connection opened
```