"""Exercise stored actions against synthetic, in-memory records."""
from cash_build import root,notes
from types import SimpleNamespace as Row
from datetime import date
class Rows(list):
    def mapped(self,field):return [getattr(row,field) for row in self]
class Record(Row):
    def update(self,values):vars(self).update(values)
    write=update
def action(name,**args):
    code=root.find(f"record[@id='run_{name}']/field[@name='code']").text
    exec(code,dict(UserError=ValueError,**args))
for record in root.findall("record"):
    for f in record.findall("field"):
        if f.get("name") in ["code","compute"] and record.get("model")!="ir.sequence":
            compile(f.text,"action","exec")
        if f.get("ref") and "." not in f.get("ref"):
            assert root.find(".//record[@id='%s']"%f.get('ref')) is not None
for i,code in enumerate(notes,1):
    cur=Row(id=i,name=code,round=lambda n:round(n,2))
    j=Row(currency_id=cur,company_id=Row(id=2,currency_id=cur),type="cash",default_account_id=Row(id=4))
    r=Record(x_journal=j,x_date=date(2026,12,20),x_lines=Rows())
    action("notes",record=r)
    assert [v[2]['x_value'] for v in r.x_lines[1:]]==notes[code]
    r.x_lines=Rows([Row(x_qty=1,x_value=999)])
    try:action("notes",record=r)
    except ValueError:pass
    else:raise AssertionError("Would discard entered quantities")
    def search(domain):
        assert set(domain)=={('account_id','=',4),('company_id','=',2),('parent_state','=','posted'),('date','<=',r.x_date)}
        return Rows([Row(balance=300,amount_currency=5,currency_id=cur)])
    env={'account.move.line':Row(search=search),'ir.sequence':Row(next_by_code=lambda _: 'CC:0001')}
    action('book',record=r,env=env)
    assert r.x_book==300
    j.company_id.currency_id=Row(id=9)
    action('book',record=r,env=env)
    assert r.x_book==5
    action('reference',records=[r],env=env)
    assert r.x_name=='CC:0001-DE-036'
try:action('validate_qty',records=[Row(x_qty=-1,x_value=10)])
except ValueError:pass
else:raise AssertionError("Negative quantity allowed")
print("Passed: automation syntax, references, IQD/USD/EUR, protection, ledger filters, currency, sequence, quantity")
