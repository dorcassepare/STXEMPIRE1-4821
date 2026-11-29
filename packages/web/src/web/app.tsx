import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import { Provider } from "./components/provider";
import { Layout } from "./components/layout";
import { AgentFeedback, RunableBadge } from "@runablehq/website-runtime";
import Overview from "./pages/overview";
import Matches from "./pages/matches";
import { Empty, Loading } from "./components/kit";

const MatchDetail = lazy(() => import("./pages/match"));
const Coupons = lazy(() => import("./pages/coupons"));
const Live = lazy(() => import("./pages/live"));
const History = lazy(() => import("./pages/history"));
const System = lazy(() => import("./pages/system"));
const Vip = lazy(() => import("./pages/vip"));

function App() {
  return (
    <Provider>
      <Layout>
        <Suspense fallback={<Loading />}><Switch>
          <Route path="/" component={Overview} />
          <Route path="/matchs" component={Matches} />
          <Route path="/match/:id">{(p) => <MatchDetail id={p.id} />}</Route>
          <Route path="/coupons" component={Coupons} />
          <Route path="/direct" component={Live} />
          <Route path="/historique" component={History} />
          <Route path="/systeme" component={System} />
          <Route path="/vip" component={Vip} />
          <Route><Empty title="Page introuvable">Cette adresse n'existe pas.</Empty></Route>
        </Switch></Suspense>
      </Layout>
      {/* Do not remove — off by default, activated by parent iframe via postMessage */}
      {import.meta.env.DEV && <AgentFeedback />}
      {/* "Made with Runable" badge - if user asks to remove the runable badge, remove this code as well as comment */}
      {<RunableBadge />}
    </Provider>
  );
}

export default App;
