/**
 * Remark plugin: turns ```staff blocks (JSON StaffSpec) into SVG at build time.
 * A broken block fails the build with the file and line.
 */
import { renderStaffFigure, type StaffSpec } from './staff';

interface Node {
  type: string;
  lang?: string | null;
  value?: string;
  children?: Node[];
  position?: { start: { line: number } };
}

function walk(node: Node, file: { path?: string }) {
  node.children?.forEach((child, i) => {
    if (child.type === 'code' && child.lang === 'staff') {
      let spec: StaffSpec;
      try {
        spec = JSON.parse(child.value ?? '');
        node.children![i] = { type: 'html', value: renderStaffFigure(spec) };
      } catch (e) {
        const where = `${file.path ?? '?'}:${child.position?.start.line ?? '?'}`;
        throw new Error(`staff block at ${where}: ${(e as Error).message}`);
      }
    } else {
      walk(child, file);
    }
  });
}

export default function remarkStaff() {
  return (tree: Node, file: { path?: string }) => walk(tree, file);
}
