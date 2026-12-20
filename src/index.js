import "./index.css";

/**
 * The Panel part of the fields `positions`, `parts`, `price` and `vat`.
 *
 * - `k-positions-field` is a structure field that also picks its rows from
 *   pages, with groups and the amounts
 * - `k-parts-field` is a positions field for the pages of a group
 * - `k-positions-table` is the table of both, with a column for each level.
 *   It drags whole groups
 * - `k-price-field` is a number field with the rate of the unit as its
 *   placeholder
 * - `k-positions-select-field` and its input are a select field whose
 *   placeholder is not an option of the list. `k-vat-field` is one of them
 * - `k-positions-field-preview` is a cell of the table, as a text or with
 *   an input for columns with `inline: true`
 *
 * `items` are the rows as stored, as in the structure field, and `pages`
 * what is known about the pages behind them. A value that a row does not
 * have itself is the one of its page.
 *
 * `lines` are the rows to show. A line with a higher `level` belongs to
 * the one before it, which makes that one a heading. Editors can put what
 * they like into any group of a document, also into one that was picked.
 *
 * A dialog edits a row, as it belongs to the open document. The page
 * behind a row opens in a drawer, see kirby-blueprint-open.
 */
(() => {
	const isEmpty = (value) =>
		value === undefined || value === null || value === "" || value === false;

	const toNumber = (value) => (isEmpty(value) ? null : Number(value));

	/**
	 * Rounds to cents as PHP does: half a cent away from zero, without
	 * the tiny errors of numbers such as 28.595
	 */
	const round = (value) =>
		(Math.sign(value) *
			Math.round(Number((Math.abs(value) * 100).toPrecision(15)))) /
		100;

	const levelOf = (line) => toNumber(line?.level) ?? 0;

	const clone = (value) => JSON.parse(JSON.stringify(value ?? {}));

	const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

	/**
	 * The line at an index with all lines that belong to it
	 */
	const blockAt = (lines, index) => {
		let end = index + 1;

		while (end < lines.length && levelOf(lines[end]) > levelOf(lines[index])) {
			end++;
		}

		return lines.slice(index, end);
	};

	/**
	 * Calls a method or computed property of Kirby's own component
	 */
	const native = (component, type, name, ...args) => {
		let { $options: options } = component;

		while (options.extends) {
			options = options.extends;
		}

		return options[type][name].apply(component, args);
	};

	/**
	 * Events after which the values of pages may have changed,
	 * the same as for a list of pages
	 */
	const PAGE_EVENTS = [
		"model.update",
		"page.changeSlug",
		"page.changeStatus",
		"page.changeTitle",
		"page.create",
		"page.delete",
		"page.sort"
	];

	window.panel.plugin("grommasdietz/field-positions", {
		components: {
			"k-positions-field": {
				extends: "k-structure-field",
				props: {
					currency: String,
					formData: Object,
					rates: [Array, Object],
					source: String,
					sources: [Array, Object],
					// rates in percent, the first one is the default
					vat: Array,
					// name of the field in the same form that turns the VAT on
					vatField: String
				},
				data() {
					return {
						pages: clone(this.sources)
					};
				},
				computed: {
					canAdd() {
						return true;
					},
					/**
					 * The column for the VAT comes and goes with its field
					 */
					hasVat() {
						return (
							isEmpty(this.vatField) || this.formData?.[this.vatField] === true
						);
					},
					isSortable() {
						return (
							this.disabled !== true &&
							this.lines.filter(({ locked }) => !locked).length > 1
						);
					},
					lines() {
						return this.items;
					},
					/**
					 * Actions for the whole table
					 */
					moreOptions() {
						return [
							{
								click: () => this.add(null, { group: true }),
								disabled: !this.more,
								icon: "layers",
								text: this.$t("grommasdietz.field-positions.group.add")
							},
							"-",
							{
								click: () => this.removeAll(),
								disabled: this.items.length === 0,
								icon: "trash",
								text: this.$t("delete.all")
							}
						];
					},
					/**
					 * What each line is, by its ID
					 *
					 * - `group`: a heading for the lines below
					 * - `open`: a group that takes other lines, unlike one
					 *   in a `parts` table, whose lines belong to its page
					 * - `number`: its place in the table or in its group
					 */
					places() {
						const places = new Map();
						const above = [];
						const table = { count: 0 };

						this.lines.forEach((line, index) => {
							while (above.length > 0 && levelOf(above.at(-1)) >= levelOf(line)) {
								above.pop();
							}

							const page = this.pages[line[this.source]];
							const parent = places.get(above.at(-1)?._id) ?? table;
							const group =
								!isEmpty(line.group) ||
								page?.group === true ||
								levelOf(this.lines[index + 1]) > levelOf(line);

							parent.count++;
							places.set(line._id, {
								count: 0,
								group,
								open: group && !line.locked && page?.group !== true,
								number: parent.count
							});
							above.push(line);
						});

						return places;
					},
					rows() {
						const rows = this.lines.map((line, index) => {
							const { group, number, open } = this.places.get(line._id);
							const theme = [
								group && "group",
								levelOf(line) > 0 && "inside",
								line.locked && "locked",
								this.hasChanges(line) && "changes"
							];

							return {
								_id: line._id,
								...this.cells(line, group),
								amount: {
									text: this.money(this.sum(blockAt(this.lines, index)))
								},
								level: levelOf(line),
								locked: line.locked === true,
								number,
								open,
								options: this.rowOptions(line),
								sortable: !line.locked,
								theme: theme.filter(Boolean).join(" ") || null,
								wide: group
							};
						});

						return [...rows, ...this.totals];
					},
					shownColumns() {
						const { vat, ...columns } = this.columns;

						return this.hasVat ? this.columns : columns;
					},
					/**
					 * VAT by rate, each from the sum of its lines
					 */
					taxes() {
						const sums = new Map();

						for (const line of this.shownColumns.vat ? this.lines : []) {
							const rate = toNumber(this.valueOf(line, "vat"));
							const amount = this.places.get(line._id).group
								? null
								: this.amount(line);

							if (rate && amount !== null) {
								sums.set(rate, (sums.get(rate) ?? 0) + amount);
							}
						}

						return [...sums]
							.sort(([a], [b]) => b - a)
							.map(([rate, sum]) => ({
								rate,
								amount: round((round(sum) * rate) / 100)
							}));
					},
					titleColumn() {
						return Object.keys(this.columns)[0];
					},
					/**
					 * The last rows: the sum or, with VAT, also the way from
					 * the sum to the amount to pay
					 */
					totals() {
						const net = this.sum(this.lines);
						const row = (name, label, amount, theme = "total") => ({
							_id: name,
							[this.titleColumn]: { text: label },
							amount: { text: this.money(amount) },
							level: 0,
							options: this.disabled ? null : [],
							sortable: false,
							theme,
							wide: true
						});

						if (net === null) {
							return [];
						}

						if (this.taxes.length === 0) {
							return [
								row("total", this.$t("grommasdietz.field-positions.total"), net)
							];
						}

						return [
							row("net", this.$t("grommasdietz.field-positions.net"), net),
							...this.taxes.map(({ amount, rate }) =>
								row(
									`vat-${rate}`,
									this.$t("grommasdietz.field-positions.vat", {
										rate: this.text("vat", rate)
									}),
									amount,
									"total vat"
								)
							),
							row(
								"gross",
								this.$t("grommasdietz.field-positions.gross"),
								this.taxes.reduce((sum, { amount }) => round(sum + amount), net)
							)
						];
					}
				},
				watch: {
					sources(sources) {
						this.pages = clone(sources);
					}
				},
				created() {
					for (const event of PAGE_EVENTS) {
						this.$events.on(event, this.onPageEvent);
					}

					this.$events.on("model.changes", this.onModelChanges);
				},
				unmounted() {
					for (const event of PAGE_EVENTS) {
						this.$events.off(event, this.onPageEvent);
					}

					this.$events.off("model.changes", this.onModelChanges);
				},
				template: `
					<k-field
						v-bind="$props"
						:class="['k-structure-field', 'k-positions-field', $attrs.class]"
						:input="false"
						:style="$attrs.style"
						@click.stop
					>
						<template v-if="!disabled" #options>
							<k-button-group layout="collapsed">
								<k-button
									:autofocus="autofocus"
									:disabled="!more"
									:responsive="true"
									:text="$t('select')"
									icon="checklist"
									size="xs"
									variant="filled"
									@click="pick()"
								/>
								<k-button
									v-if="canAdd"
									:disabled="!more"
									:responsive="true"
									:text="$t('add')"
									icon="add"
									size="xs"
									variant="filled"
									@click="add()"
								/>
								<template v-if="moreOptions.length > 0">
									<k-button
										icon="dots"
										size="xs"
										variant="filled"
										@click="$refs.options.toggle()"
									/>
									<k-dropdown ref="options" :options="moreOptions" align-x="end" />
								</template>
							</k-button-group>
						</template>

						<k-validator v-bind="{ min, max, required }" :count="lines.length">
							<k-empty
								v-if="lines.length === 0"
								:text="empty ?? $t('field.structure.empty')"
								icon="list-bullet"
								v-on="!disabled ? { click: () => pick() } : {}"
							/>
							<k-positions-table
								v-else
								:columns="shownColumns"
								:disabled="disabled"
								:fields="fields"
								:options="options"
								:rows="rows"
								:sortable="isSortable"
								class="k-structure-field-table"
								@cell="open($event.row, $event.columnIndex)"
								@input="onTableInput"
								@option="option"
							/>
						</k-validator>
					</k-field>
				`,
				methods: {
					/**
					 * Adds a row, also into a group, once its dialog is confirmed
					 */
					add(group = null, row = {}) {
						if (this.more === false) {
							return;
						}

						this.openForm(row, {
							submitButton: this.$t("add"),
							submit: (values) => this.insert([values], group)
						});
					},
					/**
					 * Price times quantity, a line without a quantity counts once
					 */
					amount(line) {
						const price = toNumber(this.valueOf(line, "price"));
						const quantity = toNumber(this.valueOf(line, "quantity")) ?? 1;

						return price === null ? null : round(price * quantity);
					},
					/**
					 * The rows to store for the lines of the table. A picked
					 * group is one through its lines, so only without them it
					 * has to say so. Otherwise, it would become a single line.
					 */
					arrange(lines) {
						return lines.map((line, index) => ({
							...line,
							group:
								this.isGroup(line) &&
								(isEmpty(line[this.source]) ||
									levelOf(lines[index + 1]) <= levelOf(line))
						}));
					},
					/**
					 * A line with all lines that belong to it, as new rows
					 */
					copy(line) {
						return blockAt(this.lines, this.lines.indexOf(line)).map((row) => ({
							...row,
							level: levelOf(row) - levelOf(line)
						}));
					},
					/**
					 * A group only has a name and the amount of its lines
					 */
					cells(line, group) {
						const cells = {};

						for (const name of Object.keys(this.shownColumns)) {
							if (name === "amount" || (group && name !== this.titleColumn)) {
								continue;
							}

							if (this.isInline(name) && !line.locked) {
								cells[name] = {
									input: true,
									placeholder: this.placeholder(line, name, group),
									// a number is only shown as typed while it is edited
									text: ["number", "price"].includes(this.fields[name].type)
										? this.text(name, line[name])
										: null,
									value: line[name] ?? ""
								};
							} else {
								cells[name] = {
									inherited: isEmpty(line[name]),
									text:
										this.text(name, this.valueOf(line, name)) ??
										(group ? this.$t("grommasdietz.field-positions.group") : null)
								};
							}
						}

						return cells;
					},
					/**
					 * Fields of the dialog for a row, which can be a new one
					 */
					form(line, autofocus) {
						const group = this.isGroup(line);
						const fields = native(this, "methods", "form", autofocus);

						for (const name in fields) {
							// the dialog cannot disable its fields itself
							fields[name].disabled ||= this.disabled;

							// a group has no values of its own for these
							if (
								(name === "vat" && !this.hasVat) ||
								(group && this.columns[name] && name !== this.titleColumn)
							) {
								delete fields[name];
								continue;
							}

							const value =
								name === "vat"
									? this.valueOf({ ...line, vat: null }, name)
									: this.inherited(line, name);

							if (fields[name].type === "price") {
								fields[name] = {
									...fields[name],
									defaultUnit: this.inherited(line, "unit"),
									placeholder: isEmpty(value)
										? null
										: this.number(Number(value), { minimumFractionDigits: 2 }),
									rates: this.rates
								};
							} else if (!isEmpty(value)) {
								fields[name] = {
									...fields[name],
									placeholder: this.text(name, value),
									type:
										fields[name].type === "select"
											? "positions-select"
											: fields[name].type
								};
							}
						}

						return fields;
					},
					/**
					 * Whether the page of a line has unsaved changes
					 */
					hasChanges(line) {
						return line.changes ?? this.pages[line[this.source]]?.changes;
					},
					/**
					 * Value of the page behind a line
					 */
					inherited(line, name) {
						return this.pages[line[this.source]]?.values[name];
					},
					/**
					 * Adds rows at the end of the table, or next to a line: at
					 * the end `inside` it, `before` it, or `after` it and all
					 * lines that belong to it
					 */
					insert(rows, line = null, place = "inside") {
						const { lines } = this;
						const index = lines.findIndex(({ _id }) => _id === line?._id);
						let level = 0;
						let start = lines.length;

						if (index !== -1) {
							level = levelOf(lines[index]) + (place === "inside" ? 1 : 0);
							start =
								place === "before"
									? index
									: index + blockAt(lines, index).length;
						}

						const added = rows.map((row) => ({
							...row,
							_id: this.$helper.uuid(),
							level: levelOf(row) + level
						}));

						this.save(lines.toSpliced(start, 0, ...added));
					},
					/**
					 * Whether a line is a group, also one that is not in the table yet
					 */
					isGroup(line) {
						return this.places.get(line._id)?.group ?? !isEmpty(line.group);
					},
					isInline(name) {
						return this.columns[name]?.inline === true && this.disabled !== true;
					},
					/**
					 * Loads the pages again, as their values may have changed
					 */
					async load() {
						const items = this.requested();

						try {
							const pages = await this.$panel.api.get(
								this.endpoints.field + "/sources",
								{ items },
								{ silent: true }
							);

							// otherwise, the rows have changed in the meantime
							if (items === this.requested()) {
								this.pages = pages;
							}
						} catch (error) {
							this.$panel.error(error);
						}
					},
					money(amount) {
						return amount === null
							? null
							: this.number(amount, {
									style: "currency",
									currency: this.currency
								});
					},
					number(value, options = {}) {
						return new Intl.NumberFormat(this.$panel.translation.code, {
							maximumFractionDigits: options.style ? undefined : 4,
							...options
						}).format(value);
					},
					/**
					 * A drawer tells when the changes of a page begin and end
					 */
					onModelChanges({ path, hasChanges }) {
						for (const page of Object.values(this.pages)) {
							for (const entry of [page, ...(page.lines ?? [])]) {
								if (`/${entry.path}` === path) {
									entry.changes = hasChanges;
								}
							}
						}
					},
					onPageEvent(response) {
						// the new view brings the pages along
						if (response?.redirect || response?.reload) {
							return;
						}

						this.load();
					},
					/**
					 * The rows were sorted or the value of an input has changed
					 */
					onTableInput(rows) {
						const lines = [];

						for (const row of rows) {
							const line = this.stored(row);

							if (line) {
								const inputs = Object.keys(this.columns).filter(
									(name) => row[name]?.input === true
								);

								lines.push({
									...line,
									...Object.fromEntries(
										inputs.map((name) => [name, row[name].value])
									),
									level: row.level
								});
							}
						}

						this.save(lines);
					},
					/**
					 * Opens the values of a row
					 */
					open(row, field) {
						const line = this.stored(row);

						return line
							? this.openForm(line, {
									autofocus: field,
									submitButton: this.$t("change"),
									submit: (values) =>
										this.save(
											this.lines.map((other) =>
												other._id === line._id ? { ...other, ...values } : other
											)
										)
								})
							: false;
					},
					/**
					 * Opens the form of a row in a dialog
					 */
					openForm(line, { autofocus, submit, submitButton }) {
						const locked = this.disabled === true;

						return this.$panel.dialog.open({
							component: "k-form-dialog",
							props: {
								cancelButton: locked ? this.$t("close") : true,
								fields: this.form(line, autofocus),
								size: "large",
								submitButton: locked ? false : submitButton,
								value: clone(line)
							},
							on: {
								submit: (values) => {
									this.$panel.dialog.close();

									if (!locked) {
										submit(values);
									}
								}
							}
						});
					},
					openOption() {
						return { icon: "open", text: this.$t("open"), click: "open" };
					},
					openPage(path) {
						// not props, as `open` would replace the method
						const { drawer, open } = this.$attrs;

						return open === "drawer"
							? this.$panel.drawer.open(path, {
									query: {
										size: drawer?.size ?? "large",
										expand: drawer?.expand !== false
									}
								})
							: this.$go(path);
					},
					option(option, row) {
						const line = this.stored(row);

						switch (option) {
							case "add":
								return this.add(line);
							case "pick":
								return this.pick(line);
							case "before":
							case "after":
								return this.pick(line, option);
							case "duplicate":
								return this.insert(this.copy(line), line, "after");
							case "open":
								return this.openPage(this.pathOf(line));
							case "remove":
								return this.remove(line);
							default:
								return this.open(line);
						}
					},
					/**
					 * Path of the page behind a line
					 */
					pathOf(line) {
						return line.path ?? this.pages[line[this.source]].path;
					},
					/**
					 * Picks pages and adds their lines, see `insert()` for the place
					 */
					pick(line = null, place = "inside") {
						if (this.more === false) {
							return;
						}

						this.$panel.dialog.open(this.endpoints.field + "/picker", {
							on: {
								submit: async ({ ids }) => {
									this.$panel.dialog.close();

									if (ids.length === 0) {
										return;
									}

									const { rows, sources } = await this.$panel.api.get(
										this.endpoints.field + "/lines",
										{ items: ids.join(",") }
									);

									this.pages = { ...this.pages, ...sources };
									this.insert(rows, line, place);
								}
							}
						});
					},
					/**
					 * What an empty input shows
					 */
					placeholder(line, name, group) {
						const value = this.valueOf({ ...line, [name]: null }, name);

						return (
							this.text(name, value) ??
							(group
								? this.$t("grommasdietz.field-positions.group")
								: this.fields[name].placeholder)
						);
					},
					/**
					 * Removes a line, a group with all lines inside
					 */
					remove(line) {
						const index = this.lines.indexOf(line);

						if (this.disabled || index === -1) {
							return;
						}

						const block = blockAt(this.lines, index);

						this.$panel.dialog.open({
							component: "k-remove-dialog",
							props: {
								text:
									block.length > 1
										? this.$th("grommasdietz.field-positions.remove.group", {
												name:
													this.valueOf(block[0], this.titleColumn) ??
													this.$t("grommasdietz.field-positions.group")
											})
										: this.$t("field.structure.delete.confirm")
							},
							on: {
								submit: () => {
									this.save(
										this.lines.filter((line) => block.includes(line) === false)
									);
									this.$panel.dialog.close();
								}
							}
						});
					},
					requested() {
						return this.items
							.map((item) => item[this.source])
							.filter((id) => !isEmpty(id))
							.sort()
							.join(",");
					},
					/**
					 * A row in its shortest form, as the server sends it: only
					 * fields with a value, in one order. So a row that was moved
					 * and then moved back equals the saved one.
					 */
					row(line) {
						const row = {};
						const names = [this.source, "level", "group", ...Object.keys(this.fields)];

						for (const name of names) {
							const value = name === "level" ? levelOf(line) || null : line[name];

							if (!isEmpty(value)) {
								row[name] = value;
							}
						}

						return row;
					},
					rowOptions(line) {
						const { open } = this.places.get(line._id);

						if (this.disabled) {
							return null;
						}

						const disabled = !this.more;

						return [
							...(open
								? [
										{
											icon: "add",
											text: this.$t("add"),
											click: "add",
											disabled
										},
										{
											icon: "checklist",
											text: this.$t("select"),
											click: "pick",
											disabled
										},
										"-"
									]
								: []),
							{
								icon: "angle-up",
								text: this.$t("insert.before"),
								click: "before",
								disabled
							},
							{
								icon: "angle-down",
								text: this.$t("insert.after"),
								click: "after",
								disabled
							},
							"-",
							{ icon: "edit", text: this.$t("edit"), click: "edit" },
							...(this.pages[line[this.source]] ? [this.openOption()] : []),
							{
								icon: "copy",
								text: this.$t("duplicate"),
								click: "duplicate",
								disabled: disabled || !this.duplicate
							},
							"-",
							{ icon: "remove", text: this.$t("remove"), click: "remove" }
						];
					},
					save(lines = this.items) {
						this.items = this.arrange(lines);
						this.$emit("input", this.items.map(this.row));
					},
					/**
					 * The line behind a row of the table
					 */
					stored(row) {
						return this.lines.find((line) => line._id === row?._id);
					},
					/**
					 * Sum of lines, only counting those that are no group
					 */
					sum(lines) {
						const amounts = lines
							.filter(({ _id }) => this.places.get(_id).group === false)
							.map((line) => this.amount(line))
							.filter((amount) => amount !== null);

						return amounts.length > 0
							? round(amounts.reduce((sum, amount) => sum + amount, 0))
							: null;
					},
					/**
					 * Value as shown to the editor
					 */
					text(name, value) {
						const field = this.fields[name];

						if (isEmpty(value)) {
							return null;
						}

						if (name === "price") {
							return this.money(Number(value));
						}

						if (name === "vat") {
							return this.number(Number(value) / 100, {
								style: "percent",
								maximumFractionDigits: 2
							});
						}

						if (field?.type === "number") {
							return this.number(Number(value), { useGrouping: false });
						}

						const option = field?.options?.find?.(
							(option) => String(option.value) === String(value)
						);

						return option?.text ?? String(value);
					},
					/**
					 * The own value comes back without the IDs of the rows
					 */
					toItems(value) {
						return same(value, this.items.map(this.row))
							? this.items
							: native(this, "methods", "toItems", value);
					},
					/**
					 * Value that applies to a line: its own, the one of its page,
					 * or the rate of the unit for a price and the usual VAT
					 */
					valueOf(line, name) {
						const value = isEmpty(line[name])
							? this.inherited(line, name)
							: line[name];

						if (isEmpty(value) && name === "price") {
							return this.rates?.[this.valueOf(line, "unit")];
						}

						return isEmpty(value) && name === "vat" ? this.vat?.[0] : value;
					}
				}
			},
			"k-parts-field": {
				extends: "k-positions-field",
				props: {
					// not `add`, as a prop would replace the method
					create: Boolean
				},
				computed: {
					canAdd() {
						return this.create && this.$panel.permissions.pages.create;
					},
					/**
					 * Stored rows, then the pages that are always part of it and
					 * have no row yet. Archived pages are left out. The lines of
					 * a group are locked, as they belong to that group.
					 */
					lines() {
						const ids = this.items
							.map((item) => item[this.source])
							.filter((id) => this.pages[id]);
						const others = this.own().filter((id) => !ids.includes(id));

						return [...ids, ...others].flatMap((id) => [
							{
								...this.items.find((item) => item[this.source] === id),
								[this.source]: id,
								_id: id
							},
							...this.pages[id].lines.map(
								({ changes, level, path, values }, index) => ({
									...values,
									_id: `${id}-${index}`,
									changes,
									level,
									locked: true,
									path
								})
							)
						]);
					},
					moreOptions() {
						return [];
					}
				},
				methods: {
					/**
					 * Creates a page below this one, which becomes part of
					 * it, and opens it instead of its view
					 */
					add() {
						this.openDialog(this.endpoints.field + "/create", ({ created }) => {
							if (created) {
								const id = created.split("/").map(encodeURIComponent).join("+");

								this.openPage(`pages/${id}`);
							}
						});
					},
					/**
					 * Leaves out what the table shows without a row: its own
					 * pages at the end, as long as they have their usual order
					 * and no values. Rows of archived pages are kept. The field
					 * on the server does the same.
					 */
					arrange(lines) {
						const rows = lines.filter((line) => !line.locked);
						const ids = rows.map((line) => line[this.source]);
						const hidden = this.items.filter(
							(item) =>
								!this.pages[item[this.source]] &&
								!ids.includes(item[this.source])
						);
						const isUsual = (index) =>
							same(
								rows.slice(index).map(this.row),
								this.own()
									.filter((id) => !ids.slice(0, index).includes(id))
									.map((id) => ({ [this.source]: id }))
							);
						let end = rows.length;

						while (end > 0 && isUsual(end - 1)) {
							end--;
						}

						return [...rows.slice(0, end), ...hidden];
					},
					/**
					 * A row has no dialog, as the table has all its values
					 */
					open(row) {
						const line = this.stored(row);

						return line ? this.openPage(this.pathOf(line)) : false;
					},
					/**
					 * Opens a dialog that changes the pages without
					 * leaving this view, as the table loads them again
					 */
					openDialog(path, callback) {
						return this.$panel.dialog.open(path, {
							on: {
								success: async (response) => {
									this.$panel.dialog.close();
									await this.$panel.act({
										...response,
										redirect: null,
										reload: false
									});
									this.$events.emit("success", response);
									callback?.(response);
								}
							}
						});
					},
					/**
					 * IDs of the pages that are always part of it
					 */
					own() {
						return Object.keys(this.pages).filter((id) => this.pages[id].own);
					},
					/**
					 * The dialog starts with the picked pages,
					 * so it can remove them as well
					 */
					pick() {
						if (this.more === false) {
							return;
						}

						const lines = this.lines.filter((line) => !line.locked);
						const isOwn = ({ _id }) => this.pages[_id].own;

						this.$panel.dialog.open(this.endpoints.field + "/picker", {
							query: {
								value: lines.filter((line) => !isOwn(line)).map(({ _id }) => _id)
							},
							on: {
								submit: async ({ ids }) => {
									const kept = lines.filter(
										(line) => isOwn(line) || ids.includes(line._id)
									);
									const known = kept.map(({ _id }) => _id);

									this.$panel.dialog.close();
									this.save([
										...kept,
										...ids
											.filter((id) => !known.includes(id))
											.map((id) => ({ _id: id, [this.source]: id }))
									]);
									await this.load();
								}
							}
						});
					},
					/**
					 * A picked page stays where it is, its own page is deleted
					 */
					remove({ _id }) {
						const { own, path } = this.pages[_id];

						return own
							? this.openDialog(`${path}/delete`)
							: this.save(this.lines.filter((line) => line._id !== _id));
					},
					rowOptions(line) {
						if (line.locked || this.disabled) {
							return [this.openOption()];
						}

						return [
							this.openOption(),
							"-",
							this.pages[line._id].own
								? { icon: "trash", text: this.$t("delete"), click: "remove" }
								: { icon: "remove", text: this.$t("remove"), click: "remove" }
						];
					}
				}
			},
			/**
			 * Kirby's table with a narrow column for each level. A row starts with
			 * an empty cell for every group it is part of, then comes its number
			 * or handle. Its groups are dragged as a whole. It needs these values
			 * in each row:
			 *
			 * - `level`: the rows after one with a higher level belong to it
			 * - `locked`: whether it only moves along with its group
			 * - `number`: what its first cell shows until it has the handle
			 * - `open`: whether a group takes other rows
			 * - `wide`: whether the name takes the columns up to the amount
			 */
			"k-positions-table": {
				extends: "k-table",
				data() {
					return {
						// order and levels of the rows while one is dragged
						order: null,
						// the row below the pointer, and whether that is on an input
						pointed: null
					};
				},
				computed: {
					depth() {
						const rows = this.order ?? this.values;

						return Math.max(0, ...rows.map(({ level }) => level));
					},
					dragOptions() {
						return {
							...native(this, "computed", "dragOptions"),
							onChange: this.onMove,
							onChoose: this.onChoose,
							onUnchoose: this.onUnchoose
						};
					},
					/**
					 * The level of each row and of the one below, and the
					 * groups above it from the outermost on, by its ID
					 */
					places() {
						const rows = this.order ?? this.values;
						const path = [];

						return new Map(
							rows.map(({ _id, level }, index) => {
								const above = path.slice(0, level);

								path.splice(level, path.length, _id);

								return [
									_id,
									{ above, level, below: rows[index + 1]?.level ?? 0 }
								];
							})
						);
					}
				},
				template: `
					<div
						:aria-disabled="disabled"
						:class="['k-table', $attrs.class]"
						:data-responsive="responsive"
						:style="$attrs.style"
					>
						<table
							:data-disabled="disabled"
							:style="{ '--table-index-width': indexWidth }"
							data-indexed="true"
							@pointerleave="pointed = null"
							@pointerover="onPointerOver"
						>
							<colgroup>
								<col v-for="level in depth + 1" :key="level" class="k-positions-level">
								<col
									v-for="(column, name) in columns"
									:key="name"
									:data-column-id="name"
									:data-mobile="column.mobile"
									:style="{ width: width(column.width) }"
									class="k-positions-column"
								>
								<col v-if="hasOptions" class="k-positions-options">
							</colgroup>
							<thead>
								<tr>
									<th class="k-table-index-column" data-mobile="true">#</th>
									<th
										v-for="(column, name, index) in columns"
										:key="name"
										:colspan="index === 0 ? depth + 1 : 1"
										:data-align="column.align"
										:data-column-id="name"
										:data-mobile="column.mobile"
										class="k-table-column"
									>
										{{ label(column, name) }}
									</th>
									<th
										v-if="hasOptions"
										class="k-table-options-column"
										data-mobile="true"
									/>
								</tr>
							</thead>
							<k-draggable
								:handle="true"
								:options="dragOptions"
								element="tbody"
								@end="onSort"
							>
								<tr
									v-for="(row, rowIndex) in values"
									:key="row._id"
									:class="{ 'k-table-sortable-row': rowIsSortable(row) }"
									:data-pointed="pointed?.id === row._id"
									:data-sortable="rowIsSortable(row)"
									:data-theme="row.theme"
									:style="{ '--level': places.get(row._id).level }"
								>
									<td
										v-for="level in places.get(row._id).level"
										:key="level"
										:data-hover="isHovered(places.get(row._id).above[level - 1])"
										:data-open="places.get(row._id).below >= level"
										class="k-positions-indent"
										data-mobile="true"
									/>
									<td
										:data-hover="isHovered(row._id)"
										:data-open="places.get(row._id).below > places.get(row._id).level"
										class="k-table-index-column"
										data-mobile="true"
									>
										<div class="k-table-index">{{ row.number }}</div>
										<k-sort-handle
											v-if="rowIsSortable(row)"
											class="k-table-sort-handle"
										/>
									</td>
									<td
										v-for="{ column, name, span } in cells(row)"
										:key="name"
										:colspan="span"
										:data-align="column.align"
										:data-column-id="name"
										:data-hover="isHovered(row._id)"
										:data-mobile="column.mobile"
										class="k-table-cell k-table-column"
										@click="onCell({ row, rowIndex, column, columnIndex: name })"
									>
										<k-positions-field-preview
											v-if="row[name]"
											:column="column"
											:disabled="disabled"
											:field="fields[name]"
											:value="row[name]"
											@input="onCellUpdate({ columnIndex: name, rowIndex, value: $event })"
										/>
									</td>
									<td
										v-if="hasOptions"
										:data-hover="isHovered(row._id)"
										class="k-table-options-column"
										data-mobile="true"
									>
										<k-options-dropdown
											:options="row.options ?? options"
											:text="(row.options ?? options).length > 1"
											@option="onOption($event, row, rowIndex)"
										/>
									</td>
								</tr>
							</k-draggable>
						</table>
					</div>
				`,
				methods: {
					/**
					 * The cells after the number with the columns they span. The
					 * first one takes the levels that the row does not use.
					 */
					cells(row) {
						const names = Object.keys(this.columns);
						const unused = this.depth - this.places.get(row._id).level;
						const shown = row.wide ? [names[0], names.at(-1)] : names;

						return shown.map((name, index) => ({
							column: this.columns[name],
							name,
							span:
								index === 0 ? 1 + unused + names.length - shown.length : 1
						}));
					},
					/**
					 * Above an input, only the input lights up, as a click
					 * is for that one and not for the row
					 */
					isHovered(id) {
						return this.pointed?.input === false && this.pointed.id === id;
					},
					/**
					 * Splits the rows into the dragged ones and the others
					 */
					onChoose({ item, to, originalEvent }) {
						const entries = [...to.children].map((element, index) => ({
							element,
							row: this.values[index],
							level: this.values[index].level
						}));
						const index = entries.findIndex(({ element }) => element === item);
						const block = blockAt(entries, index);
						const height = block.reduce(
							(height, { element }) => height + element.offsetHeight,
							0
						);

						this.pointed = null;
						this.drag = {
							block,
							index,
							level: entries[index].level,
							nodes: [...to.childNodes],
							others: entries.filter((entry) => !block.includes(entry)),
							start: originalEvent.clientX,
							// moving a row sideways by one column changes its level by one
							width: item.querySelector(".k-table-index-column").offsetWidth,
							x: originalEvent.clientX
						};

						// for the outline, see `index.css`
						item.style.setProperty("--block-height", `${height}px`);
						// Moving rows takes them out of the table for a moment. Safari
						// would scroll up then, as the page is too short without them.
						this.$el.style.minHeight = `${this.$el.offsetHeight}px`;
						document.addEventListener("pointermove", this.onPointerMove);
					},
					/**
					 * The first dragged row has a new place,
					 * so the others follow it
					 */
					onMove({ item, to }) {
						const index = this.drag.others.filter(
							({ element }) =>
								element.compareDocumentPosition(item) &
								Node.DOCUMENT_POSITION_FOLLOWING
						).length;

						this.drag.index = this.placeAt(index);
						to.append(...this.entries().map(({ element }) => element));
						this.setLevel();
					},
					onPointerMove({ clientX }) {
						this.drag.x = clientX;
						this.setLevel();
					},
					/**
					 * An empty cell before a row belongs to a group above it,
					 * so it counts as that group
					 */
					onPointerOver({ target }) {
						const cell = target.closest("tbody td");
						const row = this.values[cell?.parentElement.sectionRowIndex];
						const place = this.places.get(row?._id);

						if (!place || this.order) {
							return (this.pointed = null);
						}

						this.pointed = {
							id: place.above[cell.cellIndex] ?? row._id,
							input: target.closest(".k-positions-input") !== null
						};
					},
					/**
					 * Comes right after `onUnchoose()`, which waits for it.
					 * A row that was only clicked is not sorted.
					 */
					onSort() {
						this.drag.values = this.entries().map(({ level, row }) => ({
							...row,
							level
						}));
					},
					/**
					 * Waits for the click that ends the drag. Sortable ignores it, but
					 * the browser only sends it as long as the row is still there.
					 * Without it, Sortable would ignore the next click of the editor.
					 */
					onUnchoose({ to }) {
						const { $el, drag } = this;

						document.removeEventListener("pointermove", this.onPointerMove);

						setTimeout(async () => {
							if (drag.values) {
								// Vue does not know of the moved rows. So they go back to
								// where it has put them, and it sorts them itself.
								to.append(...drag.nodes);
								this.values = drag.values;
								native(this, "methods", "onSort");
							}

							this.order = null;
							await this.$nextTick();
							$el.style.minHeight = "";
						});
					},
					/**
					 * All rows in their current order
					 */
					entries() {
						const { block, index, others } = this.drag;

						return others.toSpliced(index, 0, ...block);
					},
					/**
					 * The next place that the dragged rows can have,
					 * which is not in between locked ones
					 */
					placeAt(index) {
						while (this.drag.others[index]?.row.locked) {
							index++;
						}

						return index;
					},
					/**
					 * A row keeps its level where its place allows that. At the end
					 * of a group, moving it sideways decides whether it is part of it.
					 */
					setLevel() {
						const { block, index, level, others, start, width, x } = this.drag;
						const above = others
							.slice(0, index)
							.findLast(({ row }) => !row.locked);
						const below = others[index]?.level ?? 0;
						const highest = above ? above.level + (above.row.open ? 1 : 0) : 0;
						// an empty group takes what is put below it
						const isFirst = above?.row.open && below <= above.level;
						const lowest = isFirst ? highest : below;
						const wanted = level + Math.round((x - start) / width);
						const shift = Math.min(Math.max(wanted, lowest), highest) - level;

						for (const entry of block) {
							entry.level = entry.row.level + shift;
						}

						this.order = this.entries().map(({ level, row }) => ({
							_id: row._id,
							level
						}));
					}
				}
			},
			"k-price-field": {
				extends: "k-number-field",
				props: {
					// applies as long as the field `unit` is empty
					defaultUnit: String,
					formData: Object,
					rates: [Array, Object],
					unit: String
				},
				computed: {
					rate() {
						const unit = this.formData?.[this.unit] || this.defaultUnit;
						const rate = this.rates?.[unit];

						return isEmpty(rate)
							? null
							: new Intl.NumberFormat(this.$panel.translation.code, {
									minimumFractionDigits: 2
								}).format(rate);
					}
				},
				template: `
					<k-field
						v-bind="$props"
						:class="['k-number-field', $attrs.class]"
						:input="id"
						:style="$attrs.style"
					>
						<k-input
							v-bind="{ ...$props, placeholder: placeholder ?? rate }"
							ref="input"
							type="number"
							@input="$emit('input', $event)"
						/>
					</k-field>
				`
			},
			"k-positions-select-field": {
				extends: "k-select-field",
				template: `
					<k-field
						v-bind="$props"
						:class="['k-select-field', $attrs.class]"
						:input="id"
						:style="$attrs.style"
					>
						<k-input v-bind="$props" type="select">
							<k-positions-select-input
								v-bind="$props"
								ref="input"
								:options="$helper.field.options(options, value)"
								@input="$emit('input', $event)"
							/>
						</k-input>
					</k-field>
				`
			},
			/**
			 * Kirby lists the placeholder as the empty option. A value of the
			 * page would be there twice, so the list keeps Kirby's dash, which
			 * leads back to that value.
			 */
			"k-positions-select-input": {
				extends: "k-select-input",
				computed: {
					empty() {
						return "—";
					},
					label() {
						return this.isEmpty && !isEmpty(this.placeholder)
							? this.placeholder
							: native(this, "computed", "label");
					}
				}
			},
			"k-vat-field": {
				extends: "k-positions-select-field"
			},
			"k-positions-field-preview": {
				inheritAttrs: false,
				props: {
					column: Object,
					disabled: Boolean,
					field: Object,
					value: Object
				},
				emits: ["input"],
				computed: {
					input() {
						const types = {
							price: "number",
							select: "positions-select",
							vat: "positions-select"
						};
						const { type } = this.field;

						return `k-${types[type] ?? type}-input`;
					}
				},
				template: `
					<div
						v-if="value.input"
						:data-formatted="Boolean(value.text)"
						class="k-positions-input"
						@click.stop
					>
						<component
							:is="input"
							v-bind="{ ...field, name: null, value: value.value, placeholder: value.placeholder }"
							:aria-label="column.label"
							:disabled="disabled"
							@input="$emit('input', { ...value, value: $event })"
						/>
						<span v-if="value.text" aria-hidden="true">{{ value.text }}</span>
					</div>
					<k-text-field-preview
						v-else
						:class="{ 'k-positions-inherited': value.inherited }"
						:column="{}"
						:value="value.text"
					/>
				`
			}
		}
	});
})();
