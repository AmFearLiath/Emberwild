import { questCatalogue } from '../src/core/catalog/questCatalogue.js';
import { AdminQuestEditorModule } from '../src/admin/modules/questEditor.js';

const editor = new AdminQuestEditorModule({});
const tree = editor._buildQuestTreeStructure(questCatalogue.getAll());
console.log('Categories:', tree.map(c => ({ id: c.id, label: c.label, count: c.count, subs: c.subcategories.map(s => ({ id: s.id, quests: s.quests.length })) })));
