import { AuthGate } from "../features/auth-gate";

export default function Home() {
  return <AuthGate />;
}
