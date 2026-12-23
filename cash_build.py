"""Build the optional GPA Cash Count data module for Odoo 20."""
import xml.etree.ElementTree as X
from zipfile import ZipFile, ZIP_DEFLATED, ZipInfo
from pathlib import Path
from textwrap import dedent
root=X.Element('odoo')
def rec(xmlid,resource,**vals):
    el=X.SubElement(root,'record',id=xmlid,model=resource)
    for name,value in vals.items():
        f=X.SubElement(el,'field',name=name)
        if isinstance(value,dict): f.attrib.update(value)
        else: f.text=str(value)
    return el
def ref(key): return {'ref':key}
def ev(v): return {'eval':v}
def xml(el,name,txt):
    X.SubElement(el,'field',name=name,type='xml').append(X.fromstring(txt))
head='x_gpa_cash_count'
line='x_gpa_cash_note'
for key,model,title in [('count',head,'GPA Cash Count'),('note',line,'GPA Cash Denomination')]:
    rec(key,'ir.model',name=title,model=model,state='manual')
def field(model,name,title,kind,**options):
    return rec(model+'_'+name,'ir.model.fields',model_id=ref(model),name='x_'+name,field_description=title,ttype=kind,state='manual',**options)
def link(m,n,t,target):
    field(m,n,t,'many2one',relation=target,on_delete='restrict',required=ev('True'))
field('count','date','Cash Count Date','date',required=ev('True'))
link('count','journal','Cash Account','account.journal')
link('count','company','Company','res.company')
link('count','currency','Currency','res.currency')
for name,title in [('custodian','Cash Custodian'),('witness','Count Witness')]:
    field('count',name,title,'many2one',relation='res.users')
field('count','notes','Notes','text')
field('count','book','Book Balance','float')
field('note','parent','Cash Count','many2one',relation=head,on_delete='cascade',required=ev('True'))
field('note','value','Denomination','integer',required=ev('True'))
field('note','qty','Quantity','integer')
field('note','amount','Amount','float',depends='x_value,x_qty',compute="""for row in self:
    row['x_amount'] = row.x_value * row.x_qty""",store=ev('True'))
field('count','lines','Cash Denominations','one2many',relation=line,relation_field='x_parent')
field('count','total','Total Physical Cash','float',depends='x_lines.x_amount',compute="""for row in self:
    row['x_total'] = sum(row.x_lines.mapped('x_amount'))""",store=ev('True'))
field('count','difference','Cash Difference','float',depends='x_total,x_book',compute="""for row in self:
    row['x_difference'] = row.x_total - row.x_book""",store=ev('True'))
for model,path in [('count','x_company'),('note','x_parent.x_company')]:
    rec('access_'+model,'ir.model.access',name='GPA cash '+model,model_id=ref(model),group_id=ref('account.group_account_user'),perm_read=ev('True'),perm_create=ev('True'),perm_write=ev('True'),perm_unlink=ev('True'))
    rec('company_'+model,'ir.rule',name='GPA cash company '+model,model_id=ref(model),domain_force="[('%s','in',company_ids)]"%path)
seq=X.SubElement(root,'data',noupdate='1')
r=rec('numbering','ir.sequence',name='GPA Cash Count',code='gpa_tools.cash.count',prefix='CC:',padding=4,number_increment=1,implementation='standard',company_id=ev('False'))
root.remove(r);seq.append(r)
def automation(key,title,trigger,code,fields=(),model='count'):
    opts={}
    if fields: opts['on_change_field_ids']=ev("[(6,0,["+','.join("ref('count_"+f+"')" for f in fields)+"])]")
    rec('rule_'+key,'base.automation',name=title,model_id=ref(model),trigger=trigger,**opts)
    rec('run_'+key,'ir.actions.server',name=title,model_id=ref(model),state='code',base_automation_id=ref('rule_'+key),code=dedent(code).strip())
notes={'IQD':[50000,25000,10000,5000,1000,500,250],'USD':[100,50,20,10,5,2,1],'EUR':[500,200,100,50,20,10,5]}
automation('notes','GPA • Load banknotes','on_change',f"""
    j = record.x_journal
    denominations = {notes!r}
    currency = (j.currency_id or j.company_id.currency_id) if j else False
    values = denominations.get(currency.name) if currency else []
    if j and not values:
        raise UserError('No banknotes configured for this currency.')
    if sorted(record.x_lines.mapped('x_value')) != sorted(values):
        if any(record.x_lines.mapped('x_qty')):
            raise UserError('Clear entered quantities before changing currency.')
        commands = [(5, 0, 0)]
        for value in values:
            commands.append((0, 0, {{'x_name':'Bank Note','x_value':value,'x_qty':0}}))
        record.update({{'x_lines':commands}})
    record.update({{'x_currency':currency.id if currency else False, 'x_company':j.company_id.id if j else False}})
""",['journal'])
balance="""
j = record.x_journal
amount = 0.0
if j and record.x_date:
    if j.type != 'cash' or not j.default_account_id:
        raise UserError('Select a cash journal with a default account.')
    currency = j.currency_id or j.company_id.currency_id
    domain = [('company_id','=',j.company_id.id),('account_id','=',j.default_account_id.id),('parent_state','=','posted'),('date','<=',record.x_date)]
    ledger = env['account.move.line'].search(domain)
    if currency == j.company_id.currency_id:
        amount = sum(ledger.mapped('balance'))
    else:
        for item in ledger:
            if item.currency_id != currency:
                raise UserError('Review mixed currencies on this cash account.')
        amount = sum(ledger.mapped('amount_currency'))
    amount = currency.round(amount)
record.update({'x_book':amount})
"""
automation('book','GPA • Read posted balance','on_change',balance,['journal','date'])
automation('reference','GPA • Assign count reference','on_create',"""
    months = ['JA','FE','MR','AP','MY','JN','JL','AG','SE','OC','NV','DE']
    for item in records:
        date = item.x_date
        if not date:
            raise UserError('A count date is required.')
        number = env['ir.sequence'].next_by_code('gpa_tools.cash.count')
        if not number:
            raise UserError('Missing GPA cash count sequence.')
        item.write({'x_name':'%s-%s-%03d' % (number,months[date.month-1],date.year-1990)})
""")
automation('validate','GPA • Validate count','on_create_or_write',f"""
    denominations = {notes!r}
    for item in records:
        j = item.x_journal
        cur = j.currency_id or j.company_id.currency_id
        if j.type != 'cash' or not j.default_account_id or item.x_company != j.company_id or item.x_currency != cur:
            raise UserError('Check journal, company and currency.')
        if not denominations.get(cur.name) or sorted(item.x_lines.mapped('x_value')) != sorted(denominations[cur.name]):
            raise UserError('The denominations do not match the selected currency.')
""")
automation('validate_qty','GPA • Validate banknote quantity','on_create_or_write',"""
    for item in records:
        if item.x_qty < 0 or item.x_value <= 0:
            raise UserError('Enter a nonnegative quantity and a positive denomination.')
""",model='note')
def view(kind,arch):
    xml(rec('cash_'+kind,'ir.ui.view',name='GPA Cash Count '+kind,model=head),'arch',arch)
view('list','''<list default_order="x_date desc,id desc"><field name="x_name" string="Cash Count Reference"/><field name="x_date"/><field name="x_journal"/><field name="x_custodian"/><field name="x_currency"/><field name="x_total"/><field name="x_book"/><field name="x_difference" decoration-danger="x_difference &lt; 0" decoration-success="x_difference == 0"/></list>''')
view('form','''<form duplicate="false"><sheet><h1><field name="x_name" readonly="1"/></h1>
<group><group><field name="x_date"/><field name="x_journal" domain="[('type','=','cash')]" options="{'no_create':True}"/><field name="x_company" readonly="1" force_save="1"/><field name="x_currency" readonly="1" force_save="1"/></group>
<group><field name="x_custodian"/><field name="x_witness"/><field name="x_total" readonly="1"/><field name="x_book" readonly="1" force_save="1"/><field name="x_difference" readonly="1" decoration-danger="x_difference &lt; 0"/></group></group>
<notebook><page string="Cash Denominations"><field name="x_lines"><list editable="bottom" create="0" delete="0" default_order="x_value desc"><field name="x_name" string="Description" readonly="1" force_save="1"/><field name="x_value" readonly="1" force_save="1"/><field name="x_qty"/><field name="x_amount" readonly="1" sum="Total"/></list></field></page></notebook>
<field name="x_notes" placeholder="Count notes"/></sheet></form>''')
view('calendar','<calendar string="Cash Count" date_start="x_date" color="x_journal" quick_create="false" create="false" edit="false"><field name="x_name"/><field name="x_total"/></calendar>')
for kind in ['pivot','graph']:
    view(kind,'<'+kind+' string="Cash Count"><field name="x_currency"/><field name="x_journal"/><field name="x_total" type="measure"/></'+kind+'>')
rec('open_counts','ir.actions.act_window',name='Cash Count',res_model=head,view_mode='list,form,calendar,pivot,graph',context="{'default_x_name':'New'}")
X.SubElement(root,'menuitem',id='cash_menu',parent='account.menu_finance',name='Cash Count',groups='account.group_account_user',action='open_counts',sequence='150')
xml(rec('sheet_pdf','ir.ui.view',name='GPA Cash Count sheet',type='qweb',key='gpa_cash_count.sheet_pdf'),'arch','''<t t-name="gpa_cash_count.sheet_pdf"><t t-call="web.html_container"><t t-foreach="docs" t-as="o"><t t-set="company" t-value="o.x_company"/><t t-call="web.internal_layout"><div class="page">
<h2>Cash Count · <span t-field="o.x_name"/></h2><p><span t-field="o.x_date"/> · <span t-field="o.x_journal"/> · <span t-field="o.x_currency"/></p>
<table class="table table-sm"><thead><tr><th>Banknote</th><th>Quantity</th><th>Amount</th></tr></thead><tbody>
<tr t-foreach="o.x_lines.sorted('x_value',reverse=True)" t-as="n"><td t-field="n.x_value"/><td t-field="n.x_qty"/><td t-field="n.x_amount"/></tr></tbody></table>
<p>Total physical cash: <strong t-field="o.x_total"/></p><p>Book balance: <span t-field="o.x_book"/></p><p>Difference: <strong t-field="o.x_difference"/></p><p t-field="o.x_notes"/>
<div style="margin-top:65px"><p>Custodian: <span t-field="o.x_custodian"/> __________________</p><p>Witness: <span t-field="o.x_witness"/> __________________</p></div></div></t></t></t></t>''')
rec('print_count','ir.actions.report',name='Cash Count Report',model=head,report_name='gpa_cash_count.sheet_pdf',report_type='qweb-pdf',binding_model_id=ref('count'),binding_type='report')
data=X.tostring(root,encoding='utf-8')
X.fromstring(data)
manifest={'name':'GPA Cash Count','version':'1.0.0','installable':True,'depends':['account','web','base_automation'],'license':'LGPL-3','data':['cash.xml']}
def make_package(target):
    # The legacy view syntax and delegation model differ before 18 and 17.
    tree=X.fromstring(data)
    if target<18:
        for view_node in tree.iter('list'): view_node.tag='tree'
        tree.find("record[@id='open_counts']/field[@name='view_mode']").text="tree,form,calendar,pivot,graph"
    if target==16:
        for rule in tree.findall("record[@model='base.automation']"):
            action=tree.find("record[@id='run_"+rule.get('id')[5:]+"']")
            action.remove(action.find("field[@name='base_automation_id']"))
            tree.remove(action)
            tree.insert(list(tree).index(rule),action)
            X.SubElement(rule,"field",name="action_server_id",ref=action.get('id'))
    filename='gpa_cash_count'+('' if target==20 else '_'+str(target))+'.zip'
    with ZipFile(filename,'w',ZIP_DEFLATED) as z:
        z.writestr(ZipInfo('gpa_cash_count/__init__.py'),'')
        z.writestr(ZipInfo('gpa_cash_count/__manifest__.py'),repr(manifest))
        z.writestr(ZipInfo('gpa_cash_count/cash.xml'),X.tostring(tree,encoding='utf-8'))
    

for target in (16,17,20):make_package(target)
