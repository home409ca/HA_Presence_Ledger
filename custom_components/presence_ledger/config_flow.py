"""Multi-step UI setup."""
from copy import deepcopy
import voluptuous as vol
from homeassistant.core import callback
from homeassistant import config_entries
from homeassistant.helpers import selector as sel
from .const import DOMAIN, TITLE
from .models import profile


def entities(domain):
    return sel.EntitySelector(sel.EntitySelectorConfig(domain=domain,multiple=True))


def choice(items):
    return sel.SelectSelector(sel.SelectSelectorConfig(options=items,mode=sel.SelectSelectorMode.DROPDOWN))


class LedgerFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION=1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return LedgerOptionsFlow()


    async def async_step_user(self,user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input and user_input["people"]:
            self.title=user_input.get("name") or TITLE
            self.todo=list(user_input["people"])
            self.settings=dict(people={},children={},delay=120,gap=30,retention=int(user_input["retention"]))
            return await self.async_step_person()
        return self.async_show_form(step_id="user",data_schema=vol.Schema({
            vol.Optional("name",default=TITLE):str,
            vol.Required("people"):entities("person"),
            vol.Required("retention",default="24"):choice(["3","6","12","24","36","0"]),
        }))

    async def async_step_person(self,user_input=None):
        self.person=self.todo[0]
        if user_input and user_input["zones"]:
            self.zones=list(user_input["zones"])
            self.settings["people"][self.person]=profile(self.person,user_input.get("sources"),{})
            return await self.async_step_zone()
        return self.async_show_form(step_id="person",description_placeholders={"person":self.person},
            data_schema=vol.Schema({vol.Optional("sources"):entities("device_tracker"),
                                    vol.Required("zones"):entities("zone")}))

    async def async_step_zone(self,user_input=None):
        if user_input:
            self.settings["people"][self.person]["zones"][self.zones.pop(0)]=user_input["kind"]
            if not self.zones:
                self.todo.pop(0)
                if self.todo:
                    return await self.async_step_person()
                return self.async_create_entry(title=self.title,data={"initial":self.settings})
        return self.async_show_form(step_id="zone",description_placeholders={"zone":self.zones[0],"person":self.person},
            data_schema=vol.Schema({vol.Required("kind",default="other"):choice([
                {"value":"work","label":"Praca"},{"value":"care","label":"Opieka"},
                {"value":"other","label":"Inny pobyt"}])}))

class LedgerOptionsFlow(config_entries.OptionsFlow):
    """Edit a single person using the same transactional settings as the panel."""

    async def async_step_init(self,user_input=None):
        if not hasattr(self.config_entry,"runtime_data") or not self.hass.data.get(DOMAIN):
            return self.async_abort(reason="not_loaded")
        self.before=deepcopy(self.hass.data[DOMAIN].ledger.config)
        if user_input:
            self.entity=user_input["person"]
            self.key=next((k for k,p in self.before["people"].items()
                           if p["entity"]==self.entity),self.entity)
            self.person=deepcopy(self.before["people"].get(self.key) or profile(self.entity,[],{}))
            if self.person["entity"]!=self.entity:
                return self.async_abort(reason="conflict")
            return await self.async_step_assign()
        return self.async_show_form(step_id="init",data_schema=vol.Schema({
            vol.Required("person"):sel.EntitySelector(sel.EntitySelectorConfig(domain="person"))
        }))

    async def async_step_assign(self,user_input=None):
        p=self.person
        errors={}
        if user_input:
            if user_input.get("zones"):
                self.zones=list(user_input["zones"])
                self.selected={}
                p["active"]=user_input["active"]
                p["sources"]=user_input.get("sources") or [self.entity]
                return await self.async_step_kind()
            errors["zones"]="required"
        sources=[s for s in p["sources"] if s.startswith("device_tracker.")]
        return self.async_show_form(step_id="assign",errors=errors,
            description_placeholders={"person":self.entity},data_schema=vol.Schema({
                vol.Required("zones",default=list(p["zones"])):entities("zone"),
                vol.Optional("sources",default=sources):entities("device_tracker"),
                vol.Required("active",default=p["active"]):bool,
            }))

    async def async_step_kind(self,user_input=None):
        zone=self.zones[0]
        if user_input:
            self.selected[zone]=user_input["kind"]
            self.zones.pop(0)
            if self.zones:
                return await self.async_step_kind()
            updated=deepcopy(self.before)
            self.person["zones"]=self.selected
            updated["people"][self.key]=self.person
            runtime=self.hass.data.get(DOMAIN)
            if not runtime:
                return self.async_abort(reason="not_loaded")
            try:
                await runtime.call("settings",{"previous":self.before,"config":updated})
            except ValueError as err:
                return self.async_abort(reason="invalid_settings",description_placeholders={"error":str(err)})
            return self.async_create_entry(title="",data=dict(self.config_entry.options))
        return self.async_show_form(step_id="kind",
            description_placeholders={"zone":zone,"person":self.entity},data_schema=vol.Schema({
                vol.Required("kind",default=self.person["zones"].get(zone,"other")):choice([
                    {"value":"other","label":"Zwykły pobyt (np. Dom)"},
                    {"value":"work","label":"Praca"},{"value":"care","label":"Opieka"}])}))
