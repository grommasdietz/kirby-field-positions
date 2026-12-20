{let e=e=>e==null||e===``||e===!1,t=t=>e(t)?null:Number(t),n=e=>Math.sign(e)*Math.round(Number((Math.abs(e)*100).toPrecision(15)))/100,r=e=>t(e?.level)??0,i=e=>JSON.parse(JSON.stringify(e??{})),a=(e,t)=>JSON.stringify(e)===JSON.stringify(t),o=(e,t)=>{let n=t+1;for(;n<e.length&&r(e[n])>r(e[t]);)n++;return e.slice(t,n)},s=(e,t,n,...r)=>{let{$options:i}=e;for(;i.extends;)i=i.extends;return i[t][n].apply(e,r)},c=[`model.update`,`page.changeSlug`,`page.changeStatus`,`page.changeTitle`,`page.create`,`page.delete`,`page.sort`];window.panel.plugin(`grommasdietz/field-positions`,{components:{"k-positions-field":{extends:`k-structure-field`,props:{currency:String,formData:Object,rates:[Array,Object],source:String,sources:[Array,Object],vat:Array,vatField:String},data(){return{pages:i(this.sources)}},computed:{canAdd(){return!0},hasVat(){return e(this.vatField)||this.formData?.[this.vatField]===!0},isSortable(){return this.disabled!==!0&&this.lines.filter(({locked:e})=>!e).length>1},lines(){return this.items},moreOptions(){return[{click:()=>this.add(null,{group:!0}),disabled:!this.more,icon:`layers`,text:this.$t(`grommasdietz.field-positions.group.add`)},`-`,{click:()=>this.removeAll(),disabled:this.items.length===0,icon:`trash`,text:this.$t(`delete.all`)}]},places(){let t=/* @__PURE__ */ new Map,n=[],i={count:0};return this.lines.forEach((a,o)=>{for(;n.length>0&&r(n.at(-1))>=r(a);)n.pop();let s=this.pages[a[this.source]],c=t.get(n.at(-1)?._id)??i,l=!e(a.group)||s?.group===!0||r(this.lines[o+1])>r(a);c.count++,t.set(a._id,{count:0,group:l,open:l&&!a.locked&&s?.group!==!0,number:c.count}),n.push(a)}),t},rows(){return[...this.lines.map((e,t)=>{let{group:n,number:i,open:a}=this.places.get(e._id),s=[n&&`group`,r(e)>0&&`inside`,e.locked&&`locked`,this.hasChanges(e)&&`changes`];return{_id:e._id,...this.cells(e,n),amount:{text:this.money(this.sum(o(this.lines,t)))},level:r(e),locked:e.locked===!0,number:i,open:a,options:this.rowOptions(e),sortable:!e.locked,theme:s.filter(Boolean).join(` `)||null,wide:n}}),...this.totals]},shownColumns(){let{vat:e,...t}=this.columns;return this.hasVat?this.columns:t},taxes(){let e=/* @__PURE__ */ new Map;for(let n of this.shownColumns.vat?this.lines:[]){let r=t(this.valueOf(n,`vat`)),i=this.places.get(n._id).group?null:this.amount(n);r&&i!==null&&e.set(r,(e.get(r)??0)+i)}return[...e].sort(([e],[t])=>t-e).map(([e,t])=>({rate:e,amount:n(n(t)*e/100)}))},titleColumn(){return Object.keys(this.columns)[0]},totals(){let e=this.sum(this.lines),t=(e,t,n,r=`total`)=>({_id:e,[this.titleColumn]:{text:t},amount:{text:this.money(n)},level:0,options:this.disabled?null:[],sortable:!1,theme:r,wide:!0});return e===null?[]:this.taxes.length===0?[t(`total`,this.$t(`grommasdietz.field-positions.total`),e)]:[t(`net`,this.$t(`grommasdietz.field-positions.net`),e),...this.taxes.map(({amount:e,rate:n})=>t(`vat-${n}`,this.$t(`grommasdietz.field-positions.vat`,{rate:this.text(`vat`,n)}),e,`total vat`)),t(`gross`,this.$t(`grommasdietz.field-positions.gross`),this.taxes.reduce((e,{amount:t})=>n(e+t),e))]}},watch:{sources(e){this.pages=i(e)}},created(){for(let e of c)this.$events.on(e,this.onPageEvent);this.$events.on(`model.changes`,this.onModelChanges)},unmounted(){for(let e of c)this.$events.off(e,this.onPageEvent);this.$events.off(`model.changes`,this.onModelChanges)},template:`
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
				`,methods:{add(e=null,t={}){this.more!==!1&&this.openForm(t,{submitButton:this.$t(`add`),submit:t=>this.insert([t],e)})},amount(e){let r=t(this.valueOf(e,`price`)),i=t(this.valueOf(e,`quantity`))??1;return r===null?null:n(r*i)},arrange(t){return t.map((n,i)=>({...n,group:this.isGroup(n)&&(e(n[this.source])||r(t[i+1])<=r(n))}))},copy(e){return o(this.lines,this.lines.indexOf(e)).map(t=>({...t,level:r(t)-r(e)}))},cells(t,n){let r={};for(let i of Object.keys(this.shownColumns))i===`amount`||n&&i!==this.titleColumn||(r[i]=this.isInline(i)&&!t.locked?{input:!0,placeholder:this.placeholder(t,i,n),text:[`number`,`price`].includes(this.fields[i].type)?this.text(i,t[i]):null,value:t[i]??``}:{inherited:e(t[i]),text:this.text(i,this.valueOf(t,i))??(n?this.$t(`grommasdietz.field-positions.group`):null)});return r},form(t,n){let r=this.isGroup(t),i=s(this,`methods`,`form`,n);for(let n in i){if(i[n].disabled||=this.disabled,n===`vat`&&!this.hasVat||r&&this.columns[n]&&n!==this.titleColumn){delete i[n];continue}let a=n===`vat`?this.valueOf({...t,vat:null},n):this.inherited(t,n);i[n].type===`price`?i[n]={...i[n],defaultUnit:this.inherited(t,`unit`),placeholder:e(a)?null:this.number(Number(a),{minimumFractionDigits:2}),rates:this.rates}:e(a)||(i[n]={...i[n],placeholder:this.text(n,a),type:i[n].type===`select`?`positions-select`:i[n].type})}return i},hasChanges(e){return e.changes??this.pages[e[this.source]]?.changes},inherited(e,t){return this.pages[e[this.source]]?.values[t]},insert(e,t=null,n=`inside`){let{lines:i}=this,a=i.findIndex(({_id:e})=>e===t?._id),s=0,c=i.length;a!==-1&&(s=r(i[a])+ +(n===`inside`),c=n===`before`?a:a+o(i,a).length);let l=e.map(e=>({...e,_id:this.$helper.uuid(),level:r(e)+s}));this.save(i.toSpliced(c,0,...l))},isGroup(t){return this.places.get(t._id)?.group??!e(t.group)},isInline(e){return this.columns[e]?.inline===!0&&this.disabled!==!0},async load(){let e=this.requested();try{let t=await this.$panel.api.get(this.endpoints.field+`/sources`,{items:e},{silent:!0});e===this.requested()&&(this.pages=t)}catch(e){this.$panel.error(e)}},money(e){return e===null?null:this.number(e,{style:`currency`,currency:this.currency})},number(e,t={}){return new Intl.NumberFormat(this.$panel.translation.code,{maximumFractionDigits:t.style?void 0:4,...t}).format(e)},onModelChanges({path:e,hasChanges:t}){for(let n of Object.values(this.pages))for(let r of[n,...n.lines??[]])`/${r.path}`===e&&(r.changes=t)},onPageEvent(e){e?.redirect||e?.reload||this.load()},onTableInput(e){let t=[];for(let n of e){let e=this.stored(n);if(e){let r=Object.keys(this.columns).filter(e=>n[e]?.input===!0);t.push({...e,...Object.fromEntries(r.map(e=>[e,n[e].value])),level:n.level})}}this.save(t)},open(e,t){let n=this.stored(e);return n?this.openForm(n,{autofocus:t,submitButton:this.$t(`change`),submit:e=>this.save(this.lines.map(t=>t._id===n._id?{...t,...e}:t))}):!1},openForm(e,{autofocus:t,submit:n,submitButton:r}){let a=this.disabled===!0;return this.$panel.dialog.open({component:`k-form-dialog`,props:{cancelButton:!a||this.$t(`close`),fields:this.form(e,t),size:`large`,submitButton:!a&&r,value:i(e)},on:{submit:e=>{this.$panel.dialog.close(),a||n(e)}}})},openOption(){return{icon:`open`,text:this.$t(`open`),click:`open`}},openPage(e){let{drawer:t,open:n}=this.$attrs;return n===`drawer`?this.$panel.drawer.open(e,{query:{size:t?.size??`large`,expand:t?.expand!==!1}}):this.$go(e)},option(e,t){let n=this.stored(t);switch(e){case`add`:return this.add(n);case`pick`:return this.pick(n);case`before`:case`after`:return this.pick(n,e);case`duplicate`:return this.insert(this.copy(n),n,`after`);case`open`:return this.openPage(this.pathOf(n));case`remove`:return this.remove(n);default:return this.open(n)}},pathOf(e){return e.path??this.pages[e[this.source]].path},pick(e=null,t=`inside`){this.more!==!1&&this.$panel.dialog.open(this.endpoints.field+`/picker`,{on:{submit:async({ids:n})=>{if(this.$panel.dialog.close(),n.length===0)return;let{rows:r,sources:i}=await this.$panel.api.get(this.endpoints.field+`/lines`,{items:n.join(`,`)});this.pages={...this.pages,...i},this.insert(r,e,t)}}})},placeholder(e,t,n){let r=this.valueOf({...e,[t]:null},t);return this.text(t,r)??(n?this.$t(`grommasdietz.field-positions.group`):this.fields[t].placeholder)},remove(e){let t=this.lines.indexOf(e);if(this.disabled||t===-1)return;let n=o(this.lines,t);this.$panel.dialog.open({component:`k-remove-dialog`,props:{text:n.length>1?this.$th(`grommasdietz.field-positions.remove.group`,{name:this.valueOf(n[0],this.titleColumn)??this.$t(`grommasdietz.field-positions.group`)}):this.$t(`field.structure.delete.confirm`)},on:{submit:()=>{this.save(this.lines.filter(e=>n.includes(e)===!1)),this.$panel.dialog.close()}}})},requested(){return this.items.map(e=>e[this.source]).filter(t=>!e(t)).sort().join(`,`)},row(t){let n={},i=[this.source,`level`,`group`,...Object.keys(this.fields)];for(let a of i){let i=a===`level`?r(t)||null:t[a];e(i)||(n[a]=i)}return n},rowOptions(e){let{open:t}=this.places.get(e._id);if(this.disabled)return null;let n=!this.more;return[...t?[{icon:`add`,text:this.$t(`add`),click:`add`,disabled:n},{icon:`checklist`,text:this.$t(`select`),click:`pick`,disabled:n},`-`]:[],{icon:`angle-up`,text:this.$t(`insert.before`),click:`before`,disabled:n},{icon:`angle-down`,text:this.$t(`insert.after`),click:`after`,disabled:n},`-`,{icon:`edit`,text:this.$t(`edit`),click:`edit`},...this.pages[e[this.source]]?[this.openOption()]:[],{icon:`copy`,text:this.$t(`duplicate`),click:`duplicate`,disabled:n||!this.duplicate},`-`,{icon:`remove`,text:this.$t(`remove`),click:`remove`}]},save(e=this.items){this.items=this.arrange(e),this.$emit(`input`,this.items.map(this.row))},stored(e){return this.lines.find(t=>t._id===e?._id)},sum(e){let t=e.filter(({_id:e})=>this.places.get(e).group===!1).map(e=>this.amount(e)).filter(e=>e!==null);return t.length>0?n(t.reduce((e,t)=>e+t,0)):null},text(t,n){let r=this.fields[t];return e(n)?null:t===`price`?this.money(Number(n)):t===`vat`?this.number(Number(n)/100,{style:`percent`,maximumFractionDigits:2}):r?.type===`number`?this.number(Number(n),{useGrouping:!1}):r?.options?.find?.(e=>String(e.value)===String(n))?.text??String(n)},toItems(e){return a(e,this.items.map(this.row))?this.items:s(this,`methods`,`toItems`,e)},valueOf(t,n){let r=e(t[n])?this.inherited(t,n):t[n];return e(r)&&n===`price`?this.rates?.[this.valueOf(t,`unit`)]:e(r)&&n===`vat`?this.vat?.[0]:r}}},"k-parts-field":{extends:`k-positions-field`,props:{create:Boolean},computed:{canAdd(){return this.create&&this.$panel.permissions.pages.create},lines(){let e=this.items.map(e=>e[this.source]).filter(e=>this.pages[e]),t=this.own().filter(t=>!e.includes(t));return[...e,...t].flatMap(e=>[{...this.items.find(t=>t[this.source]===e),[this.source]:e,_id:e},...this.pages[e].lines.map(({changes:t,level:n,path:r,values:i},a)=>({...i,_id:`${e}-${a}`,changes:t,level:n,locked:!0,path:r}))])},moreOptions(){return[]}},methods:{add(){this.openDialog(this.endpoints.field+`/create`,({created:e})=>{if(e){let t=e.split(`/`).map(encodeURIComponent).join(`+`);this.openPage(`pages/${t}`)}})},arrange(e){let t=e.filter(e=>!e.locked),n=t.map(e=>e[this.source]),r=this.items.filter(e=>!this.pages[e[this.source]]&&!n.includes(e[this.source])),i=e=>a(t.slice(e).map(this.row),this.own().filter(t=>!n.slice(0,e).includes(t)).map(e=>({[this.source]:e}))),o=t.length;for(;o>0&&i(o-1);)o--;return[...t.slice(0,o),...r]},open(e){let t=this.stored(e);return t?this.openPage(this.pathOf(t)):!1},openDialog(e,t){return this.$panel.dialog.open(e,{on:{success:async e=>{this.$panel.dialog.close(),await this.$panel.act({...e,redirect:null,reload:!1}),this.$events.emit(`success`,e),t?.(e)}}})},own(){return Object.keys(this.pages).filter(e=>this.pages[e].own)},pick(){if(this.more===!1)return;let e=this.lines.filter(e=>!e.locked),t=({_id:e})=>this.pages[e].own;this.$panel.dialog.open(this.endpoints.field+`/picker`,{query:{value:e.filter(e=>!t(e)).map(({_id:e})=>e)},on:{submit:async({ids:n})=>{let r=e.filter(e=>t(e)||n.includes(e._id)),i=r.map(({_id:e})=>e);this.$panel.dialog.close(),this.save([...r,...n.filter(e=>!i.includes(e)).map(e=>({_id:e,[this.source]:e}))]),await this.load()}}})},remove({_id:e}){let{own:t,path:n}=this.pages[e];return t?this.openDialog(`${n}/delete`):this.save(this.lines.filter(t=>t._id!==e))},rowOptions(e){return e.locked||this.disabled?[this.openOption()]:[this.openOption(),`-`,this.pages[e._id].own?{icon:`trash`,text:this.$t(`delete`),click:`remove`}:{icon:`remove`,text:this.$t(`remove`),click:`remove`}]}}},"k-positions-table":{extends:`k-table`,data(){return{order:null,pointed:null}},computed:{depth(){let e=this.order??this.values;return Math.max(0,...e.map(({level:e})=>e))},dragOptions(){return{...s(this,`computed`,`dragOptions`),onChange:this.onMove,onChoose:this.onChoose,onUnchoose:this.onUnchoose}},places(){let e=this.order??this.values,t=[];return new Map(e.map(({_id:n,level:r},i)=>{let a=t.slice(0,r);return t.splice(r,t.length,n),[n,{above:a,level:r,below:e[i+1]?.level??0}]}))}},template:`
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
				`,methods:{cells(e){let t=Object.keys(this.columns),n=this.depth-this.places.get(e._id).level,r=e.wide?[t[0],t.at(-1)]:t;return r.map((e,i)=>({column:this.columns[e],name:e,span:i===0?1+n+t.length-r.length:1}))},isHovered(e){return this.pointed?.input===!1&&this.pointed.id===e},onChoose({item:e,to:t,originalEvent:n}){let r=[...t.children].map((e,t)=>({element:e,row:this.values[t],level:this.values[t].level})),i=r.findIndex(({element:t})=>t===e),a=o(r,i),s=a.reduce((e,{element:t})=>e+t.offsetHeight,0);this.pointed=null,this.drag={block:a,index:i,level:r[i].level,nodes:[...t.childNodes],others:r.filter(e=>!a.includes(e)),start:n.clientX,width:e.querySelector(`.k-table-index-column`).offsetWidth,x:n.clientX},e.style.setProperty(`--block-height`,`${s}px`),this.$el.style.minHeight=`${this.$el.offsetHeight}px`,document.addEventListener(`pointermove`,this.onPointerMove)},onMove({item:e,to:t}){let n=this.drag.others.filter(({element:t})=>t.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING).length;this.drag.index=this.placeAt(n),t.append(...this.entries().map(({element:e})=>e)),this.setLevel()},onPointerMove({clientX:e}){this.drag.x=e,this.setLevel()},onPointerOver({target:e}){let t=e.closest(`tbody td`),n=this.values[t?.parentElement.sectionRowIndex],r=this.places.get(n?._id);if(!r||this.order)return this.pointed=null;this.pointed={id:r.above[t.cellIndex]??n._id,input:e.closest(`.k-positions-input`)!==null}},onSort(){this.drag.values=this.entries().map(({level:e,row:t})=>({...t,level:e}))},onUnchoose({to:e}){let{$el:t,drag:n}=this;document.removeEventListener(`pointermove`,this.onPointerMove),setTimeout(async()=>{n.values&&(e.append(...n.nodes),this.values=n.values,s(this,`methods`,`onSort`)),this.order=null,await this.$nextTick(),t.style.minHeight=``})},entries(){let{block:e,index:t,others:n}=this.drag;return n.toSpliced(t,0,...e)},placeAt(e){for(;this.drag.others[e]?.row.locked;)e++;return e},setLevel(){let{block:e,index:t,level:n,others:r,start:i,width:a,x:o}=this.drag,s=r.slice(0,t).findLast(({row:e})=>!e.locked),c=r[t]?.level??0,l=s?s.level+ +!!s.row.open:0,u=s?.row.open&&c<=s.level?l:c,d=n+Math.round((o-i)/a),f=Math.min(Math.max(d,u),l)-n;for(let t of e)t.level=t.row.level+f;this.order=this.entries().map(({level:e,row:t})=>({_id:t._id,level:e}))}}},"k-price-field":{extends:`k-number-field`,props:{defaultUnit:String,formData:Object,rates:[Array,Object],unit:String},computed:{rate(){let t=this.formData?.[this.unit]||this.defaultUnit,n=this.rates?.[t];return e(n)?null:new Intl.NumberFormat(this.$panel.translation.code,{minimumFractionDigits:2}).format(n)}},template:`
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
				`},"k-positions-select-field":{extends:`k-select-field`,template:`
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
				`},"k-positions-select-input":{extends:`k-select-input`,computed:{empty(){return`—`},label(){return this.isEmpty&&!e(this.placeholder)?this.placeholder:s(this,`computed`,`label`)}}},"k-vat-field":{extends:`k-positions-select-field`},"k-positions-field-preview":{inheritAttrs:!1,props:{column:Object,disabled:Boolean,field:Object,value:Object},emits:[`input`],computed:{input(){let e={price:`number`,select:`positions-select`,vat:`positions-select`},{type:t}=this.field;return`k-${e[t]??t}-input`}},template:`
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
				`}}})}