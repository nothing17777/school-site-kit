// Builds both themes for a fixed date and serves them while the browser tests run.
import { build } from '../../src/build.ts';
import { serve } from '../../scripts/serve.ts';

export default function setup() {
  build({ content: 'content', out: '.test-site', date: '2027-01-12' });
  build({ content: 'content', out: '.test-site/high', theme: 'high', date: '2027-01-12' });
  const server = serve('.test-site', 4199, '/school-site-kit/');
  return () => void server.close();
}
