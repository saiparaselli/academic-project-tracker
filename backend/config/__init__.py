import pymysql

# Satisfy Django 5.x mysqlclient version check when using pure-Python PyMySQL
pymysql.version_info = (2, 2, 1, "final", 0)
pymysql.install_as_MySQLdb()
