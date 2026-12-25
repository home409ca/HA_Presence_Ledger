"""Multi-step UI setup."""
import voluptuous as vol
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
