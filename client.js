import { resilientEventListener } from "./dist/resilientEventListener.js";

const abi = [
  "event TestEvent(address indexed sender, uint256 value)"
];

resilientEventListener({
  rpcUrl: "ws://localhost:8546",
  contractAddress: "0x000000000000000000000000000000000000dead",
  abi,
  eventName: "TestEvent",
  log: console.log,
  callback: (event) => {
    console.log("Client received:", event?.args);
  }
});
