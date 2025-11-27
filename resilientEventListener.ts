import WebSocket from 'isomorphic-ws';
import { Contract, InterfaceAbi, LogDescription } from "ethers";

interface ResilientEventListenerArgs {
    rpcUrl: string;
    contractAddress: string;
    abi: InterfaceAbi;
    eventName: string;
    log?: (value: string, ...values: string[]) => void;
    callback?: (log: LogDescription | null) => void;
}

interface WebSocketMessage {
    id?: number;
    result?: any;
    method?: string;
    params?: {
        subscription?: string;
        result?: any;
    };
}

const EXPECTED_PONG_BACK = 15000;
const KEEP_ALIVE_CHECK_INTERVAL = 60 * 1000;

/**
 * This function creates a resilient event listener for a given contract on an EVM-based network.
 * It uses a WebSocket connection to the EVM node specified by the rpcUrl.
 * The event listener is resilient in the sense that it will automatically reconnect in case of connection errors or closure.
 * 
 * @param args - The arguments for the event listener.
 * @param args.rpcUrl - The URL of the EVM node to connect to.
 * @param args.contractAddress - The address of the contract to listen to.
 * @param args.abi - The ABI of the contract.
 * @param args.eventName - The name of the event to listen to.
 * @param args.log - An optional logging function. If provided, it will be called with log messages.
 * @param args.callback - An optional callback function. If provided, it will be called with the parsed log data whenever an event is received.
 */
export function resilientEventListener(args: ResilientEventListenerArgs) {
    let ws: WebSocket | null = null;
    let pingTimeout: NodeJS.Timeout | null = null;
    let keepAliveInterval: NodeJS.Timeout | null = null;

    const contract = new Contract(args.contractAddress, args.abi);
    let subscriptionId: string | null = null;

    const safeLog = (...messages: string[]) => {
        if (args.log) args.log(messages.join(' '));
    };

    const startKeepAlive = () => {
        if (!ws) return;

        keepAliveInterval = setInterval(() => {
            if (!ws || ws.readyState !== ws.OPEN) {
                safeLog(`[${new Date().toISOString()}] WebSocket not open during keep-alive check`);
                return;
            }

            safeLog(`[${new Date().toISOString()}] Health check ping...`);
            const ping = { id: 2, method: "net_listening", params: [] };

            try {
                ws.send(JSON.stringify(ping));
            } catch (err) {
                safeLog(`[${new Date().toISOString()}] Failed to send ping: ${(err as Error).message}`);
            }

            pingTimeout = setTimeout(() => {
                safeLog(`[${new Date().toISOString()}] Pong timeout, terminating WebSocket`);
                ws?.terminate();
            }, EXPECTED_PONG_BACK);

        }, KEEP_ALIVE_CHECK_INTERVAL);
    };

    const cleanup = () => {
        if (keepAliveInterval) clearInterval(keepAliveInterval);
        keepAliveInterval = null;

        if (pingTimeout) clearTimeout(pingTimeout);
        pingTimeout = null;
    };

    const connect = () => {
        safeLog(`[${new Date().toISOString()}] Connecting to WebSocket ${args.rpcUrl}`);
        ws = new WebSocket(args.rpcUrl);

        ws.onerror = (err: WebSocket.ErrorEvent) => {
            safeLog(`[${new Date().toISOString()}] WebSocket error: ${err.message}`);
        };

        ws.onopen = () => {
            safeLog(`[${new Date().toISOString()}] WebSocket connection opened`);
            subscriptionId = null;

            const eventFragment = contract.getEvent(args.eventName).getFragment();
            const topicHash = eventFragment.topicHash;

            safeLog(`[${new Date().toISOString()}] Subscribing to event '${args.eventName}' with topic: ${topicHash}`);

            const subscribeRequest = {
                id: 1,
                method: "eth_subscribe",
                params: [
                    "logs",
                    { topics: [topicHash], address: args.contractAddress }
                ]
            };

            try {
                ws!.send(JSON.stringify(subscribeRequest));
            } catch (err) {
                safeLog(`[${new Date().toISOString()}] Failed to send subscription request: ${(err as Error).message}`);
            }

            startKeepAlive();
        };

        ws.onclose = () => {
            safeLog(`[${new Date().toISOString()}] WebSocket closed, attempting reconnection`);
            cleanup();
            ws = null;
            setTimeout(connect, 1000);
        };

        ws.onmessage = (event: WebSocket.MessageEvent) => {
            let parsedData: WebSocketMessage;

            try {
                const data = typeof event.data === 'string'
                    ? event.data
                    : new TextDecoder().decode(event.data);
                parsedData = JSON.parse(data) as WebSocketMessage;
            } catch (err) {
                safeLog(`[${new Date().toISOString()}] Failed to parse WebSocket message: ${(err as Error).message}`);
                return;
            }

            try {
                // Subscription success
                if (parsedData.id === 1 && parsedData.result) {
                    subscriptionId = parsedData.result;
                    safeLog(`[${new Date().toISOString()}] Subscription established ID: ${subscriptionId}`);
                    return;
                }

                // Health check Pong
                if (parsedData.id === 2) {
                    if (parsedData.result === true) safeLog(`[${new Date().toISOString()}] Pong received.`);
                    if (pingTimeout) clearTimeout(pingTimeout);
                    return;
                }

                // Contract event
                if (parsedData.method === 'eth_subscription' && parsedData.params?.subscription === subscriptionId) {
                    const log = parsedData.params.result;
                    let decodedEvent: LogDescription | null = null;

                    try {
                        decodedEvent = contract.interface.parseLog(log);
                        safeLog(`[${new Date().toISOString()}] Event received ${decodedEvent?.name}: ${decodedEvent?.args}`);
                    } catch (err) {
                        safeLog(`[${new Date().toISOString()}] Failed to parse event log: ${(err as Error).message}`);
                    }

                    args.callback?.(decodedEvent);
                }
            } catch (err) {
                safeLog(`[${new Date().toISOString()}] Unexpected error in onmessage: ${(err as Error).message}`);
            }
        };
    };

    const stop = () => {
        safeLog(`[${new Date().toISOString()}] Stopping listener`);
        cleanup();
        if (ws) {
            ws.close();
            ws = null;
        }
    };

    connect();
    return { stop };
}
