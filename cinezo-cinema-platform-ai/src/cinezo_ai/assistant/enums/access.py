from .base import TextEnum


class Role(TextEnum):
    ADMIN = "ADMIN"
    CLIENT = "CLIENT"
    STAFF = "STAFF"
    MANAGER = "MANAGER"


class Agent(TextEnum):
    CUSTOMER = "customer"
    BUSINESS = "business"
